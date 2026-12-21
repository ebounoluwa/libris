# 🔐 Authentification

[← Retour à l'index du domaine](./README.md) | [Annexes →](./99-annexes.md)

---

## Vue d'ensemble

L'inscription crée un compte pour le personnel de la bibliothèque et renvoie
l'utilisateur créé, sans mot de passe. Un code OTP `EMAIL_VERIFICATION` est envoyé par
email ; l'adresse est ensuite vérifiée avec `POST /verify-email`. Tant que le compte
n'est pas vérifié, `POST /resend-otp` permet de demander un nouveau code.

| Endpoint                         | Accès  | Rôle                                               |
| -------------------------------- | ------ | -------------------------------------------------- |
| `POST /api/v1/auth/register`     | Public | Créer un compte et envoyer le code de vérification |
| `POST /api/v1/auth/verify-email` | Public | Vérifier l'adresse email avec le code OTP          |
| `POST /api/v1/auth/resend-otp`   | Public | Renvoyer un code de vérification                   |

Les trois routes sont protégées par le même rate limiter par IP
(`RATE_LIMIT_AUTH_MAX` requêtes par `RATE_LIMIT_WINDOW_MINUTES` minutes ; voir
[conventions](../../api/conventions.md)). Un dépassement renvoie `429 TOO_MANY_REQUESTS`.

---

## 1.1 Inscription

**POST** `/api/v1/auth/register`

Crée un utilisateur (`User`) pour le personnel.

### Requête

```json
{
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "password": "motdepasse-solide"
}
```

| Champ    | Type   | Requis | Validation                                 |
| -------- | ------ | ------ | ------------------------------------------ |
| name     | string | ✅     | 2 à 100 caractères                         |
| email    | string | ✅     | email valide, normalisé (trim + minuscule) |
| password | string | ✅     | 8 caractères minimum                       |

### Règles de validation

- `email` est nettoyé et passé en minuscules.
- `password` est haché avec **argon2** ; il n'est jamais stocké en clair.
- `role` n'est pas accepté : la valeur par défaut est `LIBRARIAN`.
- Un seul compte par email (`@unique` + règle applicative).

### Réponse

**✅ 201 Created**

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Utilisateur créé avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "role": "LIBRARIAN",
    "emailVerified": false,
    "createdAt": "2026-12-06T12:00:00.000Z",
    "updatedAt": "2026-12-06T12:00:00.000Z"
  }
}
```

| Champ         | Type    | Description                    |
| ------------- | ------- | ------------------------------ |
| id            | string  | UUID de l'utilisateur          |
| name          | string  | nom complet                    |
| email         | string  | email normalisé                |
| role          | string  | `ADMIN` ou `LIBRARIAN`         |
| emailVerified | boolean | `false` à la création          |
| createdAt     | string  | date de création (ISO 8601)    |
| updatedAt     | string  | date de mise à jour (ISO 8601) |

**❌ Erreurs**

| Code HTTP | Code                   | Description                                                               |
| --------- | ---------------------- | ------------------------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`     | Corps invalide (champ manquant, email mal formé, mot de passe trop court) |
| 409       | `EMAIL_ALREADY_EXISTS` | Email déjà utilisé                                                        |
| 429       | `TOO_MANY_REQUESTS`    | Rate limiting dépassé                                                     |

Détail : [annexes du domaine](./99-annexes.md) · [référence des erreurs](../../errors/reference-erreurs.md).

### Notes

- Le mot de passe (`passwordHash`) n'est jamais renvoyé.
- Un code OTP `EMAIL_VERIFICATION` est généré, haché avec argon2 et stocké dans
  `OtpCode` ; le code en clair est envoyé par email via le notifier de vérification.
- Si l'envoi de l'email échoue, l'échec est journalisé et la création du compte reste
  effective ; le contrat de réponse est inchangé.
- L'inscription ne délivre aucun token : la connexion sera ajoutée ultérieurement.
- La réponse utilise `USER_PUBLIC_VIEW`.

---

## 1.2 Vérifier l'adresse email

**POST** `/api/v1/auth/verify-email`

Valide le code reçu par email, consomme ce code et marque le compte comme vérifié.

### Requête

```json
{
  "email": "ada@example.com",
  "code": "123456"
}
```

| Champ | Type   | Requis | Validation                                              |
| ----- | ------ | ------ | ------------------------------------------------------- |
| email | string | ✅     | email valide, normalisé (trim + minuscule)              |
| code  | string | ✅     | numérique, longueur exacte `OTP_CODE_LENGTH` (6 défaut) |

- `email` et `code` sont nettoyés (`trim`).
- une longueur ou un format de code invalide est refusé en amont par Joi.

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Adresse email vérifiée avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "role": "LIBRARIAN",
    "emailVerified": true,
    "createdAt": "2026-12-06T12:00:00.000Z",
    "updatedAt": "2026-12-06T12:00:00.000Z"
  }
}
```

`data` est l'utilisateur public (`USER_PUBLIC_VIEW`, sans `passwordHash`) avec
`emailVerified: true`.

### Règles métier

1. Retrouver l'utilisateur par email ; s'il n'existe pas → `INVALID_OTP` (`400`).
2. Retenir le dernier code `EMAIL_VERIFICATION` non consommé (`consumedAt = null`).
3. Code absent, déjà consommé → `INVALID_OTP` (`400`).
4. `attempts >= OTP_MAX_ATTEMPTS` → `OTP_MAX_ATTEMPTS_REACHED` (`429`).
5. `expiresAt <= now` → `OTP_EXPIRED` (`400`).
6. Comparer le code en clair au hash argon2 stocké :
   - code incorrect : incrémenter `attempts` ; si le maximum est atteint →
     `OTP_MAX_ATTEMPTS_REACHED` (`429`), sinon `INVALID_OTP` (`400`) ;
   - code correct : dans une transaction Prisma, marquer `OtpCode.consumedAt = now` et
     `User.emailVerified = true`, puis renvoyer l'utilisateur public.

**❌ Erreurs**

| Code HTTP | Code                       | Description                                              |
| --------- | -------------------------- | -------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`         | Corps invalide (email manquant/invalide, code mal formé) |
| 400       | `INVALID_OTP`              | Email inconnu, code absent, déjà consommé ou incorrect   |
| 400       | `OTP_EXPIRED`              | Code expiré (`expiresAt <= now`)                         |
| 429       | `OTP_MAX_ATTEMPTS_REACHED` | Nombre maximal de tentatives de vérification atteint     |
| 429       | `TOO_MANY_REQUESTS`        | Rate limiting dépassé                                    |

### Notes

- Le code en clair n'est jamais stocké : seule son empreinte argon2 est conservée.
- Un code consommé est refusé même s'il correspond au hash.
- Le code n'est pas supprimé à la consommation ; `consumedAt` le rend inactif.

---

## 1.3 Renvoyer un code de vérification

**POST** `/api/v1/auth/resend-otp`

Demande un nouveau code de vérification pour une adresse non encore vérifiée. La réponse
est générique afin de ne pas révéler l'existence du compte (anti-énumération).

### Requête

```json
{
  "email": "ada@example.com"
}
```

| Champ | Type   | Requis | Validation                                 |
| ----- | ------ | ------ | ------------------------------------------ |
| email | string | ✅     | email valide, normalisé (trim + minuscule) |

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Si un compte non vérifié existe pour cette adresse, un nouveau code de vérification a été envoyé.",
  "data": null
}
```

Le message et le statut sont identiques que le compte existe ou non, qu'il soit déjà
vérifié ou non.

### Comportement

1. Rechercher l'utilisateur par email.
2. Email inconnu ou compte déjà vérifié : ne rien créer, ne rien envoyer et renvoyer la
   réponse générique `200`.
3. Compte non vérifié :
   - marquer comme consommés (`consumedAt = now`) tous les anciens codes
     `EMAIL_VERIFICATION` non consommés de l'utilisateur ;
   - générer un nouveau code, le hacher avec argon2, calculer son expiration
     (`OTP_TTL_MINUTES`) et le persister ;
   - envoyer le code en clair par email.
     Si l'envoi échoue, l'échec est journalisé ; la réponse reste la même.

**❌ Erreurs**

| Code HTTP | Code                | Description                |
| --------- | ------------------- | -------------------------- |
| 400       | `VALIDATION_ERROR`  | Email manquant ou invalide |
| 429       | `TOO_MANY_REQUESTS` | Rate limiting dépassé      |

### Notes

- Un seul code actif non consommé par utilisateur et par `purpose` (règle applicative) :
  le renvoi invalide les anciens codes avant d'en créer un nouveau.
- Un compte déjà vérifié ne reçoit aucun nouvel email.

---

## 1.4 Traitement interne

### Inscription

```text
route → rate limiter → validator → controller → service → helper → rule → repository → Prisma
                                                        └→ notifier → mailer → provider email
```

1. **route** applique le rate limiter puis le validator.
2. **controller** lit le corps et appelle le service.
3. **service** enchaîne préparation, création de l'utilisateur, création du code de
   vérification puis envoi de l'email.
4. **helper** vérifie l'email, hache le mot de passe et assemble le payload ; puis génère,
   hache (argon2) et persiste le code OTP avec son expiration.
5. **rule** lève `EMAIL_ALREADY_EXISTS` si l'email est pris.
6. **repository** crée l'utilisateur puis le code `OtpCode` via Prisma.
7. **notifier** choisit destinataire, sujet et template ; le mailer envoie via le provider
   configuré (`smtp` ou `brevo`).

### Vérification d'email

```text
route → rate limiter → validator → controller → service → helper → rules → repositories → Prisma (transaction)
                                                             └→ utils (vérification argon2)
```

1. **helper** charge l'utilisateur et le dernier code actif ; les règles vérifient
   l'état du code, le quota de tentatives et l'expiration.
2. En cas de code incorrect, le compteur `attempts` est incrémenté via le repository.
3. En cas de succès, le helper prépare le payload (code + utilisateur + `consumedAt`) et
   le service appelle la transaction Prisma qui consomme le code et marque l'email vérifié.

### Renvoi du code

```text
route → rate limiter → validator → controller → service → helper → rules/repositories/utils/builders
                                                       └→ notifier → mailer → provider email
```

1. **helper** recherche l'utilisateur ; s'il est absent ou déjà vérifié, il renvoie `null`.
2. Sinon il invalide les anciens codes `EMAIL_VERIFICATION` puis génère, hache et persiste
   un nouveau code.
3. Le **notifier** n'envoie rien pour `null` ; l'échec d'envoi est journalisé par le mailer.

---

## 🔗 Liens Utiles

- [Index du domaine](./README.md)
- [Guide du domaine](./GUIDE.md)
- [Annexes du domaine](./99-annexes.md)
- [Référence des erreurs](../../errors/reference-erreurs.md)
- [Index global](../../README.md)

---

**Dernière mise à jour** : 21 décembre 2026
