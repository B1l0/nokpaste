// base58 implementation
const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const ALPHABET_MAP = {};
for(let i = 0; i < ALPHABET.length; i++) {
    ALPHABET_MAP[ALPHABET.charAt(i)] = i;
}
const BASE = ALPHABET.length;

function base58encode(buffer) {
    if (buffer.length === 0) return '';
    let i, j, digits = [0];
    for (i = 0; i < buffer.length; i++) {
        for (j = 0; j < digits.length; j++) digits[j] <<= 8;
        digits[0] += buffer[i];
        let carry = 0;
        for (j = 0; j < digits.length; ++j) {
            digits[j] += carry;
            carry = (digits[j] / BASE) | 0;
            digits[j] %= BASE;
        }
        while (carry) {
            digits.push(carry % BASE);
            carry = (carry / BASE) | 0;
        }
    }
    for (i = 0; buffer[i] === 0 && i < buffer.length - 1; i++) digits.push(0);
    return digits.reverse().map(function(digit) { return ALPHABET[digit]; }).join('');
}

function base58decode(string) {
    if (string.length === 0) return new Uint8Array(0);
    let i, j, bytes = [0];
    for (i = 0; i < string.length; i++) {
        let c = string[i];
        if (!(c in ALPHABET_MAP)) throw new Error('Non-base58 character');
        for (j = 0; j < bytes.length; j++) bytes[j] *= BASE;
        bytes[0] += ALPHABET_MAP[c];
        let carry = 0;
        for (j = 0; j < bytes.length; ++j) {
            bytes[j] += carry;
            carry = bytes[j] >> 8;
            bytes[j] &= 0xff;
        }
        while (carry) {
            bytes.push(carry & 0xff);
            carry >>= 8;
        }
    }
    for (i = 0; string[i] === '1' && i < string.length - 1; i++) bytes.push(0);
    return new Uint8Array(bytes.reverse());
}

class MyCrypto {
    static interation() { return 100000; }
    static keySize() { return 256; }
    static tagSize() { return 128; }

    constructor(key, vector, salt) {
        if (key) {
            this.key = key;
        } else {
            this.key = MyCrypto.getRandomBytes(32);
        }

        if (vector) {
            this.vector = vector;
        } else {
            this.vector = MyCrypto.getRandomBytes(16);
        }

        if (salt) {
            this.salt = salt;
        } else {
            this.salt = MyCrypto.getRandomBytes(8);
        }
    }

    async crypt(text, password) {
        const derivedKey = await this.deriveKey(password);
        const message = await this.aesGcmEncrypt(text, derivedKey);

        return {
            key: base58encode(MyCrypto.stringToArraybuffer(this.key)),
            vector: btoa(this.vector),
            salt: btoa(this.salt),
            message: message
        };
    }

    async decrypt(text, password) {
        const derivedKey = await this.deriveKey(password);
        return this.aesGcmDecrypt(text, derivedKey);
    }

    async deriveKey(password) {
        let keyArray = MyCrypto.stringToArraybuffer(this.key);
        if (password && password.length > 0) {
            const passwordArray = MyCrypto.stringToArraybuffer(password);
            const newKeyArray = new Uint8Array(keyArray.length + passwordArray.length);
            newKeyArray.set(keyArray, 0);
            newKeyArray.set(passwordArray, keyArray.length);
            keyArray = newKeyArray;
        }

        const importedKey = await window.crypto.subtle.importKey(
            'raw',
            keyArray,
            { name: 'PBKDF2' },
            false,
            ['deriveKey']
        );

        return window.crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: MyCrypto.stringToArraybuffer(this.salt),
                iterations: MyCrypto.interation(),
                hash: { name: 'SHA-256' }
            },
            importedKey,
            {
                name: 'AES-GCM',
                length: MyCrypto.keySize()
            },
            false,
            ['encrypt', 'decrypt']
        );
    }

    static stringToArraybuffer(message) {
        const messageArray = new Uint8Array(message.length);
        for (let i = 0; i < message.length; i++) {
            messageArray[i] = message.charCodeAt(i);
        }
        return messageArray;
    }

    static arraybufferToString(messageArray) {
        const array = new Uint8Array(messageArray);
        let message = '';
        for (let i = 0; i < array.length; i++) {
            message += String.fromCharCode(array[i]);
        }
        return message;
    }

    static utf16To8(message) {
        return encodeURIComponent(message).replace(
            /%([0-9A-F]{2})/g,
            (_, hexCharacter) => String.fromCharCode(parseInt(hexCharacter, 16))
        );
    }

    static utf8To16(message) {
        return decodeURIComponent(
            message.split('').map(
                (character) => `%${('00' + character.charCodeAt(0).toString(16)).slice(-2)}`
            ).join('')
        );
    }

    async aesGcmEncrypt(plaintext, derivedKey) {
        const alg = {
            name: 'AES-GCM',
            iv: MyCrypto.stringToArraybuffer(this.vector),
            tagLength: MyCrypto.tagSize()
        };
        const message = MyCrypto.stringToArraybuffer(MyCrypto.utf16To8(plaintext));

        // Use pako.deflate directly
        const deflated = pako.deflate(message);

        const ctBuffer = await window.crypto.subtle.encrypt(
            alg,
            derivedKey,
            deflated
        );

        return btoa(MyCrypto.arraybufferToString(ctBuffer));
    }

    async aesGcmDecrypt(ciphertext, derivedKey) {
        const alg = {
            name: 'AES-GCM',
            iv: MyCrypto.stringToArraybuffer(this.vector),
            tagLength: MyCrypto.tagSize()
        };

        const plainBuffer = await window.crypto.subtle.decrypt(
            alg,
            derivedKey,
            MyCrypto.stringToArraybuffer(atob(ciphertext))
        );

        const inflated = pako.inflate(new Uint8Array(plainBuffer));
        return MyCrypto.utf8To16(MyCrypto.arraybufferToString(inflated));
    }

    static getRandomBytes(length) {
        const byteArray = new Uint8Array(length);
        window.crypto.getRandomValues(byteArray);
        let bytes = '';
        for (let i = 0; i < length; i++) {
            bytes += String.fromCharCode(byteArray[i]);
        }
        return bytes;
    }

    static getPasteKey() {
        let newKey = window.location.hash.substring(1);
        if (newKey === '') {
            throw new Error('no encryption key given');
        }
        const ampersandPos = newKey.indexOf('&');
        if (ampersandPos > -1) {
            newKey = newKey.substring(0, ampersandPos);
        }

        let decodedBytes = base58decode(newKey);
        // pad to 32 bytes if needed
        let padded = new Uint8Array(32);
        // padding at start (equivalent to padStart)
        padded.set(decodedBytes, 32 - decodedBytes.length);

        return MyCrypto.arraybufferToString(padded);
    }
}
