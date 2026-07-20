# k-paste (Python Edition)

k-paste est une application de partage de texte (pastebin) sécurisée avec un chiffrement côté client (Zero-Knowledge). Le serveur ne stocke que des données chiffrées et n'a jamais accès au contenu original.

## Fonctionnalités

*   **Chiffrement côté client (Zero-Knowledge) :** Le texte est chiffré dans votre navigateur (AES-GCM) avant d'être envoyé au serveur. La clé de déchiffrement est générée localement et incluse dans l'URL (hash fragment, après le `#`), qui n'est jamais transmise au serveur par les navigateurs modernes. Le serveur est donc incapable de lire vos données.
*   **Protection par mot de passe :** Ajoutez une couche de sécurité supplémentaire en protégeant votre paste avec un mot de passe (utilise PBKDF2).
*   **Autodestruction (Burn after reading) :** Option pour supprimer automatiquement le paste de la base de données dès qu'il est lu pour la première fois.
*   **Expiration :** Définissez une durée de validité pour votre paste (1 heure, 1 jour, 1 semaine, 1 mois, 1 an, ou jamais). Le paste sera supprimé s'il est consulté après son expiration.
*   **Compression :** Le texte est compressé avec pako (Deflate) avant le chiffrement pour réduire la taille des données stockées.
*   **API RESTful :** Une API simple pour interagir avec le serveur.

---

## 🚀 Guide pour les Utilisateurs Finaux

### Interface Utilisateur

1.  Ouvrez votre navigateur et accédez à l'URL de l'application (par défaut `http://127.0.0.1:3000/` en local).
2.  Collez ou tapez votre texte secret dans la zone de texte principale.
3.  **Configurez les options de sécurité :**
    *   **Expiration :** Choisissez combien de temps le paste restera valide sur le serveur.
    *   **Burn after reading :** Cochez cette case si vous voulez que le paste soit détruit de la base de données après la toute première lecture par le destinataire.
    *   **Mot de passe :** Cochez pour ajouter un mot de passe optionnel. Le destinataire devra le fournir pour lire le contenu.
4.  Cliquez sur **Create Paste**.
5.  **Partagez le lien généré !**
    *   *Rappel de sécurité :* Le lien contient la clé de déchiffrement secrète (la partie après le `#`). Quiconque possède ce lien complet peut lire le message (à moins qu'il n'y ait un mot de passe en plus). Transmettez ce lien via un canal de communication sécurisé.

---

## 🛠️ Guide pour les Développeurs

### Prérequis

*   Python 3.7 ou supérieur
*   Pip (gestionnaire de paquets Python)

### Installation

Il est fortement recommandé d'utiliser un environnement virtuel pour installer les dépendances du projet afin d'éviter les conflits avec d'autres projets Python sur votre machine.

1.  **Cloner le dépôt :**
    ```bash
    git clone <votre-url-de-depot>
    cd <nom-du-dossier>
    ```

2.  **Créer un environnement virtuel :**
    ```bash
    python3 -m venv venv
    ```

3.  **Activer l'environnement virtuel :**
    *   Sur Linux/macOS :
        ```bash
        source venv/bin/activate
        ```
    *   Sur Windows :
        ```bash
        venv\Scripts\activate
        ```

4.  **Installer les dépendances :**
    ```bash
    pip install -r requirements.txt
    ```
    *(Les dépendances principales incluent Flask et Flask-SQLAlchemy).*

### Lancer l'application serveur

Une fois l'installation terminée et l'environnement virtuel activé, vous pouvez démarrer le serveur de développement :

```bash
python3 app.py
```

Le serveur sera accessible à l'adresse : `http://127.0.0.1:3000/`.

*La base de données SQLite (`kpaste.db`) sera automatiquement créée dans le dossier `instance/` lors du premier lancement.*

### API pour les Développeurs

L'API k-paste permet de créer et lire des pastes. 

> ⚠️ **Important :** Pour respecter le modèle Zero-Knowledge, vous devez implémenter le chiffrement (AES-GCM) et la compression (Deflate) côté client (dans votre application cliente) avant d'envoyer les données à l'API. Le serveur s'attend à recevoir des données déjà chiffrées.

#### 1. Créer un paste (POST `/api/components/paste`)

**Exemple de requête :**
```http
POST /api/components/paste
Content-Type: application/json

{
    "data": "base64_encrypted_data_here",
    "vector": "base64_iv_here",
    "salt": "base64_salt_here",
    "validity": "1d",
    "burn": false,
    "password": false
}
```

*   `validity` (optionnel, défaut `1d`) : Les valeurs acceptées sont `1h`, `1d`, `1w`, `1m`, `1y` ou toute autre chaîne pour "jamais".
*   `vector` : Vecteur d'initialisation (IV) encodé en base64 utilisé pour AES-GCM.
*   `salt` : Sel encodé en base64 utilisé pour la dérivation de clé (PBKDF2) si un mot de passe est utilisé.
*   `burn` (booléen) : Marque le paste pour la destruction après lecture.
*   `password` (booléen) : Indique à l'interface client de demander un mot de passe.

**Réponse de succès (200 OK) :**
```json
{
    "data": "aBcD123X"
}
```
*(Où `data` est l'ID généré pour le paste).*

#### 2. Récupérer un paste (GET `/api/components/paste/<paste_id>`)

**Exemple de requête :**
```http
GET /api/components/paste/<paste_id>
```

**Réponse de succès (200 OK) :**
```json
{
    "id": "aBcD123X",
    "data": "base64_encrypted_data_here",
    "vector": "base64_iv_here",
    "salt": "base64_salt_here",
    "burn": false,
    "password": false,
    "expires_at": "2024-12-31T23:59:59+00:00"
}
```

*Comportements spécifiques :*
*   Si le paste a expiré (basé sur `expires_at`), il est supprimé de la base de données et l'API renvoie `404 Not Found`.
*   Si `burn` est `true`, le paste est renvoyé avec succès puis immédiatement supprimé de la base de données. Les requêtes suivantes vers cet ID renverront `404 Not Found`.

## Licence

Ce projet est sous licence **GNU General Public License v3.0** (GPL-3.0). Vous êtes libre de l'utiliser, de le modifier et de le distribuer sous les mêmes conditions. Voir le fichier `LICENSE` pour plus de détails.
