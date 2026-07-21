document.addEventListener("DOMContentLoaded", function() {

    // Create new paste view
    const createBtn = document.getElementById("create-btn");
    if (createBtn) {
        const enablePassword = document.getElementById("enable-password");
        const passwordInput = document.getElementById("password");

        enablePassword.addEventListener("change", function() {
            passwordInput.style.display = this.checked ? "block" : "none";
        });

        createBtn.addEventListener("click", async function() {
            const content = document.getElementById("paste-content").value;
            if (!content) return;

            createBtn.disabled = true;
            createBtn.innerText = "Encrypting...";

            const validity = document.getElementById("validity").value;
            const burn = document.getElementById("burn").checked;
            const usePassword = document.getElementById("enable-password").checked;
            const password = usePassword ? document.getElementById("password").value : "";

            try {
                const crypto = new MyCrypto();
                const encrypted = await crypto.crypt(content, password);

                const payload = {
                    data: encrypted.message,
                    vector: encrypted.vector,
                    salt: encrypted.salt,
                    burn: burn,
                    validity: validity,
                    password: !!(usePassword && password.length > 0)
                };

                const response = await fetch("/api/components/paste", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) throw new Error("Failed to create paste");

                const result = await response.json();
                const pasteId = result.data;


                const link = window.location.origin + `/${pasteId}#${encrypted.key}`;
                document.getElementById('paste-link').value = link;
                document.getElementById('create-section').style.display = 'none';
                document.getElementById('result-section').style.display = 'block';


            } catch (err) {
                console.error(err);
                alert("Error creating paste");
                createBtn.disabled = false;
                createBtn.innerText = "Encrypt & Send";
            }
        });
    }

    // Show paste view
    if (typeof PASTE_ID !== "undefined" && PASTE_ID) {

        let encryptedData = null;
        let pasteKey = null;

        async function fetchPaste() {
            try {
                const response = await fetch(`/api/components/paste/${PASTE_ID}`);
                if (!response.ok) throw new Error("Paste not found");

                encryptedData = await response.json();
                pasteKey = MyCrypto.getPasteKey();

                if (encryptedData.password) {
                    document.getElementById("loader-view").style.display = "none";
                    document.getElementById("password-view").style.display = "block";
                } else {
                    await doDecrypt("");
                }

            } catch (err) {
                console.error(err);
                document.getElementById("loader-view").style.display = "none";
                document.getElementById("error-view").style.display = "block";
            }
        }

        async function doDecrypt(password) {
            try {
                const crypto = new MyCrypto(pasteKey, atob(encryptedData.vector), atob(encryptedData.salt));
                const decrypted = await crypto.decrypt(encryptedData.data, password);

                document.getElementById("password-view").style.display = "none";
                document.getElementById("loader-view").style.display = "none";

                const pasteView = document.getElementById("paste-view");
                pasteView.style.display = "block";

                document.getElementById("decrypted-content").value = decrypted;

                if (encryptedData.burn) {
                    document.getElementById("burn-warning").style.display = "block";
                }

            } catch (err) {
                console.error("Decryption failed:", err);
                if (encryptedData.password) {
                    document.getElementById("password-error").style.display = "block";
                } else {
                    document.getElementById("error-view").style.display = "block";
                }
            }
        }

        const decryptBtn = document.getElementById("decrypt-btn");
        if (decryptBtn) {
            decryptBtn.addEventListener("click", function() {
                const pwd = document.getElementById("decrypt-password").value;
                doDecrypt(pwd);
            });
        }

        fetchPaste();
    }
});
