# Implémentation de la validation des données dans layered-backend-architecture

[← Guide universel](guide-validation.md) · [Index documentation](../README.md)

Cette note décrit l'implémentation **actuelle** de la validation des données dans ce projet. Elle est destinée à l'équipe du projet et ne fait pas partie du guide générique.

## 1. Flux d'une requête validée

```text
Requête HTTP
    │
    ▼
Route Express
    │
    ▼
Middleware de validation Joi  ← valide et transforme req[source]
    │
    ├── succès → contrôleur → service → repository
    │
    └── échec  → AppError 400 (gestion centralisée des erreurs)
```

La validation intervient **avant** le contrôleur. Si elle échoue, le contrôleur n'est jamais appelé.

## 2. Fichiers impliqués

| Fichier                               | Rôle                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/middlewares/joi.middleware.js`   | Middleware `joiValidator` : exécute le schéma, remplace `req[source]`, transmet l'erreur.                                                                                                                                                                                                                                                                               |
| `src/constants/*Messages.constant.js` | Messages Joi par domaine (`auth`, `member`, `book`, `loan`) et messages communs (email, nom, pagination, mise à jour partielle).                                                                                                                                                                                                                                        |
| `src/validators/auth.validator.js`    | Schémas Joi : inscription (`name`, `email`, `password`), vérification d'email (`email`, `code`), renvoi de code (`email`), connexion (`email`, `password`), changement de mot de passe (`currentPassword`, `newPassword`), mot de passe oublié (`email`), vérification du code de réinitialisation (`email`, `code`) et réinitialisation (`resetToken`, `newPassword`). |
| `src/validators/member.validator.js`  | Schémas Joi Members : création, mise à jour partielle, changement de statut, query de liste et identifiant UUID v4.                                                                                                                                                                                                                                                     |
| `src/validators/loan.validator.js`    | Schémas Joi Loans : création, query de liste, query de l'historique d'un membre et identifiant UUID v4.                                                                                                                                                                                                                                                                 |
| `src/validators/index.js`             | Barrel : exporte tous les validators via spread operator.                                                                                                                                                                                                                                                                                                               |
| `src/routes/auth.routes.js`           | Applique les validators sur `register`, `verify-email`, `resend-otp`, `login`, `change-password` (après authentification et contrôle de session pour ce dernier), `forgot-password`, `verify-reset-code` et `reset-password`.                                                                                                                                           |
| `src/routes/loan.routes.js`           | Applique les validators Loans après `staffAccess` (authentification, session et rôle).                                                                                                                                                                                                                                                                                  |
| `src/routes/member.routes.js`         | Applique les validators Members après authentification, vérification de session et contrôle de rôle.                                                                                                                                                                                                                                                                    |
| Tests existants                       | `tests/unit/validators/auth.validator.test.js`, `tests/unit/validators/member.validator.test.js`, `tests/unit/validators/loan.validator.test.js`, `tests/integration/auth.routes.test.js`, `tests/integration/member.routes.test.js`, `tests/integration/loan.routes.test.js`.                                                                                          |

## 3. Contrat du middleware

Signature :

```text
middlewares.validate(schema, source = 'body')
```

Valeurs possibles pour `source` : `'body'`, `'params'` ou `'query'`.

Le middleware appelle :

```js
schema.validate(req[source], {
  convert: true,
  abortEarly: true,
  stripUnknown: false,
});
```

Conséquences importantes :

| Option                | Comportement réel                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------------------- |
| `convert: true`       | Joi convertit les types : `"42"` devient `42`, une chaîne de date devient un `Date`, etc.                   |
| `abortEarly: true`    | Seule la **première** erreur est renvoyée.                                                                  |
| `stripUnknown: false` | Les champs inconnus ne sont **pas** supprimés. Ne pas compter sur Joi pour filtrer les champs non déclarés. |

En cas de succès, `req[source]` est **remplacé** par la valeur transformée par Joi. Le contrôleur
reçoit donc les données converties, pas les valeurs brutes de la requête.

Cas particulier de `req.query` : Express 5 re-parse l'URL à chaque accès. Le middleware fige donc
la valeur validée sur la requête via `Object.defineProperty`:

```js
Object.defineProperty(req, "query", {
  value,
  writable: true,
  configurable: true,
});
```

En cas d'échec, le middleware transmet une `AppError` au gestionnaire central ; il ne construit pas lui-même la réponse HTTP.

## 4. Format de la réponse d'erreur

Une réponse standardisée est produite par le gestionnaire d'erreurs (`errorHandler`), comme pour toutes les erreurs applicatives :

```json
{
  "success": false,
  "statusCode": 400,
  "message": "L'email est requis.",
  "data": null
}
```

## 5. Convention d'écriture d'un validator

- Un fichier par domaine : `src/validators/<domaine>.validator.js`.
- Exporter un schéma nommé `<action>Dto` (convention héritée des anciens DTO).
- Le schéma doit être **plat** : il décrit directement le contenu de `req.body`, `req.params` ou `req.query`. Ne pas l'envelopper dans `Joi.object({ body: ... })`.
- Utiliser `.messages()` pour fournir des messages en français.
- Utiliser `.trim()` pour les chaînes, `.valid(...)` pour les énumérations, `.regex(...)` ou `.hex().length(24)` pour les identifiants.
- Documenter le schéma avec un commentaire JSDoc au-dessus du schéma.
- Exporter le schéma dans le barrel `src/validators/index.js`.
- Normaliser les emails avec `.trim().lowercase()` avant `.email()` : l'email est ainsi
  validé, stocké et recherché en minuscules (schémas auth et `memberCreateSchema` /
  `memberUpdateSchema`).

Exemple réel (`src/validators/auth.validator.js`) :

```js
const Joi = require('joi');

/**
 * Schéma Joi du corps d'inscription (name, email, password).
 */
exports.authRegisterSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    'any.required': 'Le nom est requis.',
    'string.base': 'Le nom doit être une chaîne de caractères.',
    'string.empty': 'Le nom est requis.',
    'string.min': 'Le nom doit contenir au moins 2 caractères.',
    'string.max': 'Le nom ne peut pas dépasser 100 caractères.',
  }),
  email: Joi.string().trim().lowercase().email().required().messages({
    'any.required': "L'email est requis.",
    'string.base': "L'email doit être une chaîne de caractères.",
    'string.empty': "L'email est requis.",
    'string.email': "L'email doit être une adresse email valide.",
  }),
  // Au moins 8 caractères, une minuscule, une majuscule, un chiffre et un caractère spécial.
  const PASSWORD_COMPLEXITY_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;

  password: Joi.string().min(8).pattern(PASSWORD_COMPLEXITY_PATTERN).required().messages({
    'any.required': 'Le mot de passe est requis.',
    'string.base': 'Le mot de passe doit être une chaîne de caractères.',
    'string.empty': 'Le mot de passe est requis.',
    'string.min': 'Le mot de passe doit contenir au moins 8 caractères.',
    'string.pattern.base':
      'Le mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.',
  }),
});
```

## 6. Utilisation dans une route

Validation du body, source par défaut :

```js
const middlewares = require("../middlewares");
const validators = require("../validators");
const controllers = require("../controllers");

router.post(
  "/register",
  middlewares.validate(validators.authRegisterSchema),
  controllers.registerUser,
);
```

Validation des paramètres d'URL :

```js
router.get(
  "/getInfosPatient/:id_patient",
  middlewares.authMiddleware,
  middlewares.checkPermission("Medecin"),
  middlewares.validate(validators.patientIdDto, "params"),
  doctorControllers.getInfosPatient,
);
```

## 7. Validators existants

| Export                      | Fichier               | Route concernée                                                                                               |
| --------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------- |
| `authRegisterSchema`        | `auth.validator.js`   | `POST /api/v1/auth/register`                                                                                  |
| `authVerifyEmailSchema`     | `auth.validator.js`   | `POST /api/v1/auth/verify-email`                                                                              |
| `authResendOtpSchema`       | `auth.validator.js`   | `POST /api/v1/auth/resend-otp`                                                                                |
| `authLoginSchema`           | `auth.validator.js`   | `POST /api/v1/auth/login`                                                                                     |
| `authChangePasswordSchema`  | `auth.validator.js`   | `POST /api/v1/auth/change-password`                                                                           |
| `authForgotPasswordSchema`  | `auth.validator.js`   | `POST /api/v1/auth/forgot-password`                                                                           |
| `authVerifyResetCodeSchema` | `auth.validator.js`   | `POST /api/v1/auth/verify-reset-code`                                                                         |
| `authResetPasswordSchema`   | `auth.validator.js`   | `POST /api/v1/auth/reset-password`                                                                            |
| `bookCreateSchema`          | `book.validator.js`   | `POST /api/v1/books`                                                                                          |
| `bookUpdateSchema`          | `book.validator.js`   | `PATCH /api/v1/books/:id`                                                                                     |
| `bookListQuerySchema`       | `book.validator.js`   | `GET /api/v1/books`                                                                                           |
| `bookIdSchema`              | `book.validator.js`   | `GET/PATCH/DELETE /api/v1/books/:id`                                                                          |
| `memberCreateSchema`        | `member.validator.js` | `POST /api/v1/members`                                                                                        |
| `memberUpdateSchema`        | `member.validator.js` | `PATCH /api/v1/members/:id`                                                                                   |
| `memberStatusSchema`        | `member.validator.js` | `PATCH /api/v1/members/:id/status`                                                                            |
| `memberListQuerySchema`     | `member.validator.js` | `GET /api/v1/members`                                                                                         |
| `memberIdSchema`            | `member.validator.js` | `GET/PATCH/DELETE /api/v1/members/:id`, `PATCH /api/v1/members/:id/status` et `GET /api/v1/members/:id/loans` |
| `loanCreateSchema`          | `loan.validator.js`   | `POST /api/v1/loans`                                                                                          |
| `loanListQuerySchema`       | `loan.validator.js`   | `GET /api/v1/loans`                                                                                           |
| `loanHistoryQuerySchema`    | `loan.validator.js`   | `GET /api/v1/members/:id/loans`                                                                               |
| `loanIdSchema`              | `loan.validator.js`   | `GET /api/v1/loans/:id` et `POST /api/v1/loans/:id/return`                                                    |

- `authRegisterSchema` : `name` (2–100 caractères), `email` normalisé et valide,
  `password` d'au moins 8 caractères avec majuscule, minuscule, chiffre et caractère spécial.
- `authVerifyEmailSchema` : `email` normalisé et valide, `code` numérique de longueur
  exacte `OTP_CODE_LENGTH` (6 par défaut), tous deux nettoyés par `trim`.
- `authResendOtpSchema` : `email` normalisé et valide.
- `authLoginSchema` : `email` normalisé et valide, `password` chaîne non vide (non nettoyée pour ne pas altérer les espaces significatifs).
- `authChangePasswordSchema` : `currentPassword` chaîne non vide, `newPassword` d'au moins 8 caractères avec majuscule, minuscule, chiffre et caractère spécial ; les deux ne sont pas nettoyés.
- `authForgotPasswordSchema` : `email` normalisé et valide.
- `authVerifyResetCodeSchema` : `email` normalisé et valide, `code` numérique de longueur exacte `OTP_CODE_LENGTH`, tous deux nettoyés par `trim` ; messages Joi issus de `RESET_CODE_MESSAGES` et complétés par la longueur attendue.
- `authResetPasswordSchema` : `resetToken` chaîne non vide nettoyée (`trim`) et `newPassword` d'au moins 8 caractères avec majuscule, minuscule, chiffre et caractère spécial (non nettoyé). Aucun `email` ni `code` n'est accepté comme substitut.
- `bookCreateSchema` : `title` (1–200 caractères), `author` (1–150 caractères),
  `isbn` normalisé (`trim`, retrait des espaces/tirets, majuscules) puis validé en ISBN-10
  ou ISBN-13, `copiesTotal` entier 1–1000 avec défaut `1`.
- `bookUpdateSchema` : mêmes règles en champs optionnels, avec au moins un champ requis.
- `bookListQuerySchema` : `page` (entier ≥ 1, défaut `1`), `limit` (entier 1–100,
  défaut `20`), `search` (chaîne nettoyée optionnelle), `available` (booléen optionnel).
- `bookIdSchema` : `id` UUID v4 requis dans les paramètres de route.
- `memberCreateSchema` : `name` nettoyé 2–100 caractères requis, `email` nettoyé puis
  passé en minuscules, email valide requis, `phone` optionnel nettoyé (6 à 20 caractères
  parmi chiffres, `+`, espaces, tirets, parenthèses).
- `memberUpdateSchema` : mêmes champs en optionnels, `phone: null` accepté pour effacer le
  téléphone, au moins un champ requis.
- `memberStatusSchema` : `status` requis, valeurs autorisées `ACTIVE` ou `SUSPENDED`.
- `memberListQuerySchema` : `page` (entier ≥ 1, défaut `1`), `limit` (entier 1–100,
  défaut `20`), `search` (chaîne nettoyée optionnelle, vide autorisée), `status` optionnel
  (`ACTIVE` ou `SUSPENDED`).
- `memberIdSchema` : `id` UUID v4 requis dans les paramètres de route.
- `loanCreateSchema` : `bookId` et `memberId` UUID v4 requis.
- `loanListQuerySchema` : `page` (entier ≥ 1, défaut `1`), `limit` (entier 1–100,
  défaut `20`), `status` optionnel (`ACTIVE`, `RETURNED` ou `OVERDUE`), `memberId` et
  `bookId` optionnels (UUID v4).
- `loanHistoryQuerySchema` : mêmes `page`, `limit` et `status`, sans `memberId` ni
  `bookId` (leur présence est refusée avec `400 VALIDATION_ERROR`).
- `loanIdSchema` : `id` UUID v4 requis dans les paramètres de route.

Les schémas `memberCreateSchema` et `memberUpdateSchema` normalisent l'email (`trim` +
minuscule) avant la validation de format ; la valeur normalisée est ensuite utilisée pour
la recherche d'unicité et le stockage.

## 8. Ajouter un validator

1. Créer `src/validators/<domaine>.validator.js` avec un schéma Joi plat.
2. L'exporter dans `src/validators/index.js` :

```js
const monDomaine = require("./monDomaine.validator");

module.exports = {
  // ...
  ...monDomaine,
};
```

3. L'appliquer dans la route, avant le controller :

```js
router.post('/ma-route', middlewares.joiValidator(validators.<action>Dto), monController.maRoute);
```

4. Si la validation porte sur `params` ou `query`, passer le second argument :

```js
middlewares.joiValidator(validators.<action>Dto, 'params');
```

## 9. Pièges à éviter

| Piège                                                 | Conséquence                                                                                           |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Envelopper le schéma dans `Joi.object({ body: ... })` | Le middleware valide déjà `req.body` : la validation échoue ou ne contrôle pas les bons champs.       |
| Croire que `stripUnknown` est actif                   | Les champs inconnus restent présents dans `req.body`.                                                 |
| Oublier que `req[source]` est remplacé                | Les controllers reçoivent des valeurs converties, pas les valeurs d'origine.                          |
| Compter sur plusieurs erreurs                         | `abortEarly: true` ne renvoie que la première erreur.                                                 |
| Utiliser `.allow('')` sans réfléchir                  | Une chaîne vide peut être acceptée et provoquer des incohérences en base.                             |
| Confondre validation et autorisation                  | Le middleware de validation ne remplace ni l'authentification ni les permissions.                     |
| Construire une réponse dans le validator ou la route  | La réponse d'erreur doit rester centralisée dans `errorHandler`.                                      |
| Ajouter un upload de fichier sans nettoyage           | Si un middleware d'upload est ajouté, prévoir la suppression du fichier lorsque la validation échoue. |

## 10. Tests recommandés

- Tester chaque schéma avec des données valides, invalides et des champs inconnus.
- Tester le middleware avec un `req` simulé pour vérifier :
  - le remplacement de `req[source]` ;
  - la transmission d'une `AppError` 400 en cas d'échec ;
  - le cas particulier de `req.query`.
- Vérifier que les routes critiques utilisent bien le validator attendu.

Tests existants :

| Fichier                                          | Couverture                                                                                                                        |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `tests/unit/validators/auth.validator.test.js`   | Champs requis, formats, normalisation `name`/`email`/`code`, schémas OTP, changement de mot de passe et flux de réinitialisation. |
| `tests/unit/validators/book.validator.test.js`   | Normalisation ISBN, formats ISBN-10/ISBN-13, bornes des champs, query liste, UUID.                                                |
| `tests/unit/validators/member.validator.test.js` | Normalisation email, bornes des champs, statut, query liste et UUID.                                                              |
| `tests/unit/validators/loan.validator.test.js`   | Création, query liste, historique membre, filtres interdits et UUID.                                                              |
| `tests/unit/middleware/joi.middleware.test.js`   | Transformation du body, `AppError` 400, `req.query` figée.                                                                        |
| `tests/integration/auth.routes.test.js`          | Comportement de la route d'inscription de bout en bout.                                                                           |
| `tests/integration/book.routes.test.js`          | Validation des corps, query et params Books et réponses `400` du domaine.                                                         |
| `tests/integration/member.routes.test.js`        | Validation des corps, query et params Members et réponses `400` du domaine.                                                       |
| `tests/integration/loan.routes.test.js`          | Validation des corps, query et params Loans et réponses `400` du domaine.                                                         |
