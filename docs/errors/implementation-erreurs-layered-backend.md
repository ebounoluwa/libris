# Implémentation de la gestion des erreurs dans layered-backend-architecture

[← Guide universel](guide-gestion-erreurs-centralisee.md) · [Index documentation](../README.md)

Cette note décrit l'implémentation **actuelle** de la gestion des erreurs dans ce projet. Elle est
destinée aux développeurs du dépôt et complète le guide générique
[Gestion centralisée des erreurs : architecture et bonnes pratiques](guide-gestion-erreurs-centralisee.md).

## 1. Principes appliqués

- Les couches métier **lèvent** une `AppError` ; elles ne construisent jamais de réponse HTTP.
- Les erreurs techniques (Prisma, JWT…) sont **normalisées** vers une `AppError`.
- Un seul middleware construit la réponse JSON finale : `errorHandler`.
- Les codes d'erreur sont **stables** et regroupés par domaine.
- La stack trace n'est exposée qu'en développement.

## 2. Arborescence réelle

```text
src/
├── constants/
│   ├── httpStatus.constant.js         # Statuts HTTP nommés
│   ├── role.constant.js               # Enum Prisma Role
│   ├── memberStatus.constant.js       # Enum Prisma MemberStatus
│   ├── loanStatus.constant.js         # Enum Prisma LoanStatus
│   ├── otpPurpose.constant.js         # Enum Prisma OtpPurpose
│   └── index.js                       # Barrel des constantes
├── errors/
│   ├── appError.error.js             # Classe AppError
│   ├── errorFactory.error.js         # Fabrique createError()
│   ├── codes/
│   │   ├── common.error.codes.js     # Codes transverses
│   │   ├── auth.error.codes.js       # Codes du domaine auth
│   │   ├── book.error.codes.js       # Codes du domaine books
│   │   ├── member.error.codes.js     # Codes du domaine members
│   │   ├── loan.error.codes.js       # Codes du domaine loans
│   │   └── index.js                  # Barrel des codes
│   ├── domains/
│   │   ├── common.errors.js          # Fabriques transverses
│   │   ├── auth.errors.js            # Fabriques du domaine auth
│   │   ├── book.errors.js            # Fabriques du domaine books
│   │   ├── member.errors.js          # Fabriques du domaine members
│   │   ├── loan.errors.js            # Fabriques du domaine loans
│   │   └── index.js                  # Barrel des fabriques
│   └── index.js                      # Point d'entrée unique
└── middlewares/
    ├── notFound.middleware.js        # Route inconnue → AppError 404
    ├── errorNormalizer.middleware.js # Erreur technique → AppError
    ├── rateLimit.middleware.js       # Limitation de débit → AppError 429
    └── errorHandler.middleware.js    # AppError → réponse HTTP
```

## 3. Rôle des fichiers

| Fichier                                     | Rôle unique                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `constants/httpStatus.constant.js`          | Exposer les statuts HTTP nommés (`BAD_REQUEST`, `NOT_FOUND`…).                                                                                                                                                                                                                                                                  |
| `constants/role.constant.js`                | Exposer les rôles de l'enum Prisma `Role` (`ROLE.ADMIN`, `ROLE.LIBRARIAN`).                                                                                                                                                                                                                                                     |
| `constants/memberStatus.constant.js`        | Exposer les statuts de l'enum Prisma `MemberStatus` (`MEMBER_STATUS.ACTIVE`, `MEMBER_STATUS.SUSPENDED`).                                                                                                                                                                                                                        |
| `constants/loanStatus.constant.js`          | Exposer les statuts de l'enum Prisma `LoanStatus` (`LOAN_STATUS.ACTIVE`, `LOAN_STATUS.RETURNED`, `LOAN_STATUS.OVERDUE`).                                                                                                                                                                                                        |
| `constants/otpPurpose.constant.js`          | Exposer les objectifs de l'enum Prisma `OtpPurpose` (`OTP_PURPOSE.EMAIL_VERIFICATION`, `OTP_PURPOSE.PASSWORD_RESET`).                                                                                                                                                                                                           |
| `constants/index.js`                        | Barrel : agrège les constantes partagées.                                                                                                                                                                                                                                                                                       |
| `errors/appError.error.js`                  | Classe de base `AppError` (`statusCode`, `errorCode`, `isOperational`).                                                                                                                                                                                                                                                         |
| `errors/errorFactory.error.js`              | Fonction `createError()` qui instancie une `AppError` (avec `data` optionnel).                                                                                                                                                                                                                                                  |
| `errors/codes/common.error.codes.js`        | Codes transverses (`VALIDATION_ERROR`, `RESOURCE_NOT_FOUND`…).                                                                                                                                                                                                                                                                  |
| `errors/codes/auth.error.codes.js`          | Codes propres au domaine auth (`EMAIL_ALREADY_EXISTS`, `INVALID_OTP`, `OTP_EXPIRED`, `OTP_MAX_ATTEMPTS_REACHED`, `INVALID_PASSWORD_RESET_TOKEN`, `INVALID_CREDENTIALS`, `INVALID_CURRENT_PASSWORD`, `PASSWORD_UNCHANGED`, `EMAIL_NOT_VERIFIED`, `TOKEN_*`, `SESSION_*`).                                                        |
| `errors/codes/book.error.codes.js`          | Codes propres au domaine books (`BOOK_NOT_FOUND`, `BOOK_ISBN_ALREADY_EXISTS`, `BOOK_COPIES_BELOW_LOANED`, `BOOK_HAS_LOANS`).                                                                                                                                                                                                    |
| `errors/codes/member.error.codes.js`        | Codes propres au domaine members (`MEMBER_NOT_FOUND`, `MEMBER_EMAIL_ALREADY_EXISTS`, `MEMBER_SUSPENDED`, `MEMBER_HAS_LOANS`).                                                                                                                                                                                                   |
| `errors/codes/loan.error.codes.js`          | Codes propres au domaine loans (`LOAN_NOT_FOUND`, `LOAN_ALREADY_RETURNED`, `LOAN_ALREADY_ACTIVE`, `LOAN_QUOTA_EXCEEDED`, `BOOK_UNAVAILABLE`).                                                                                                                                                                                   |
| `errors/codes/index.js`                     | Barrel : agrège les codes de tous les domaines.                                                                                                                                                                                                                                                                                 |
| `errors/domains/common.errors.js`           | Fabriques transverses (`validationError()`, `resourceNotFoundError()`…).                                                                                                                                                                                                                                                        |
| `errors/domains/auth.errors.js`             | Fabriques du domaine auth (`emailAlreadyExistsError()`, `invalidOtpError()`, `otpExpiredError()`, `otpMaxAttemptsReachedError()`, `invalidPasswordResetTokenError()`, `invalidCredentialsError()`, `invalidCurrentPasswordError()`, `passwordUnchangedError()`, `emailNotVerifiedError()`, `token*Error()`, `session*Error()`). |
| `errors/domains/book.errors.js`             | Fabriques du domaine books (`bookNotFoundError()`, `bookIsbnAlreadyExistsError()`, `bookCopiesBelowLoanedError()`, `bookHasLoansError()`).                                                                                                                                                                                      |
| `errors/domains/member.errors.js`           | Fabriques du domaine members (`memberNotFoundError()`, `memberEmailAlreadyExistsError()`, `memberSuspendedError()`, `memberHasLoansError()`).                                                                                                                                                                                   |
| `errors/domains/loan.errors.js`             | Fabriques du domaine loans (`loanNotFoundError()`, `loanAlreadyReturnedError()`, `loanAlreadyActiveError()`, `loanQuotaExceededError()`, `bookUnavailableError()`).                                                                                                                                                             |
| `errors/domains/index.js`                   | Barrel : agrège les fabriques de tous les domaines.                                                                                                                                                                                                                                                                             |
| `errors/index.js`                           | Point d'entrée : `AppError`, `ERROR_CODES` et fabriques.                                                                                                                                                                                                                                                                        |
| `middlewares/errorNormalizer.middleware.js` | Convertit Prisma/JWT en `AppError`. Ne répond jamais.                                                                                                                                                                                                                                                                           |
| `middlewares/errorHandler.middleware.js`    | Produit la réponse JSON finale et journalise.                                                                                                                                                                                                                                                                                   |
| `middlewares/notFound.middleware.js`        | Transforme une route inconnue en `AppError` 404.                                                                                                                                                                                                                                                                                |
| `middlewares/rateLimit.middleware.js`       | Limite le débit par IP et transmet `tooManyRequestsError()` (`429`).                                                                                                                                                                                                                                                            |

> `createError()` n'est pas exporté par le barrel `src/errors/index.js` : il reste un détail
> interne utilisé par les fabriques de `src/errors/domains/`. Une couche métier importe une
> fabrique nommée, pas la factory brute.

## 4. Contrat `AppError`

```js
// src/errors/appError.error.js
class AppError extends Error {
  constructor(message, statusCode, errorCode, data = null) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.data = data;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}
```

| Propriété       | Rôle                                                                                  |
| --------------- | ------------------------------------------------------------------------------------- |
| `message`       | Message destiné au client.                                                            |
| `statusCode`    | Statut HTTP à renvoyer (`400`, `401`, `404`…).                                        |
| `errorCode`     | Code métier stable, utilisable par le frontend.                                       |
| `data`          | Informations métier optionnelles exposées dans `data` de l'enveloppe (défaut `null`). |
| `isOperational` | `true` : erreur prévue, à ne pas journaliser comme incident.                          |
| `stack`         | Trace technique, exposée uniquement en développement via `debug`.                     |

`errorHandler` écrit `data: error.data ?? null` dans la réponse. Pour les blocages OTP et
reset token, `data` contient `{ "requiresNewCode": true }` (code expiré/consommé, tentative
épuisée, reset token invalide) ou `{ "requiresNewCode": false }` (code OTP incorrect avec
tentatives restantes).

## 5. Codes d'erreur

Les codes sont exportés via `errors.ERROR_CODES`.

### Codes transverses

| Code                      | Fabrique associée              | HTTP  |
| ------------------------- | ------------------------------ | ----- |
| `SERVER_ERROR`            | `serverError()`                | `500` |
| `ROUTE_NOT_FOUND`         | `notFound` (middleware)        | `404` |
| `VALIDATION_ERROR`        | `validationError()`            | `400` |
| `INVALID_FORMAT`          | `invalidFormatError()`         | `400` |
| `RESOURCE_NOT_FOUND`      | `resourceNotFoundError()`      | `404` |
| `RESOURCE_ALREADY_EXISTS` | `resourceAlreadyExistsError()` | `409` |
| `UNAUTHORIZED`            | `unauthorizedError()`          | `401` |
| `FORBIDDEN`               | `forbiddenError()`             | `403` |
| `TOO_MANY_REQUESTS`       | `tooManyRequestsError()`       | `429` |

### Codes du domaine auth

| Code                           | Fabrique associée                  | HTTP  |
| ------------------------------ | ---------------------------------- | ----- |
| `EMAIL_ALREADY_EXISTS`         | `emailAlreadyExistsError()`        | `409` |
| `INVALID_OTP`                  | `invalidOtpError()`                | `400` |
| `OTP_EXPIRED`                  | `otpExpiredError()`                | `400` |
| `OTP_MAX_ATTEMPTS_REACHED`     | `otpMaxAttemptsReachedError()`     | `429` |
| `INVALID_PASSWORD_RESET_TOKEN` | `invalidPasswordResetTokenError()` | `400` |
| `INVALID_CREDENTIALS`          | `invalidCredentialsError()`        | `401` |
| `INVALID_CURRENT_PASSWORD`     | `invalidCurrentPasswordError()`    | `400` |
| `PASSWORD_UNCHANGED`           | `passwordUnchangedError()`         | `400` |
| `EMAIL_NOT_VERIFIED`           | `emailNotVerifiedError()`          | `403` |
| `TOKEN_INVALID_OR_EXPIRED`     | `tokenInvalidOrExpiredError()`     | `401` |
| `INVALID_TOKEN_TYPE`           | `invalidTokenTypeError()`          | `401` |
| `TOKEN_VERSION_MISMATCH`       | `tokenVersionMismatchError()`      | `401` |
| `SESSION_NOT_FOUND`            | `sessionNotFoundError()`           | `401` |
| `SESSION_EXPIRED`              | `sessionExpiredError()`            | `401` |
| `SESSION_REVOKED`              | `sessionRevokedError()`            | `401` |

### Codes du domaine books

| Code                       | Fabrique associée              | HTTP  |
| -------------------------- | ------------------------------ | ----- |
| `BOOK_NOT_FOUND`           | `bookNotFoundError()`          | `404` |
| `BOOK_ISBN_ALREADY_EXISTS` | `bookIsbnAlreadyExistsError()` | `409` |
| `BOOK_COPIES_BELOW_LOANED` | `bookCopiesBelowLoanedError()` | `409` |
| `BOOK_HAS_LOANS`           | `bookHasLoansError()`          | `409` |

### Codes du domaine members

| Code                          | Fabrique associée                 | HTTP  |
| ----------------------------- | --------------------------------- | ----- |
| `MEMBER_NOT_FOUND`            | `memberNotFoundError()`           | `404` |
| `MEMBER_EMAIL_ALREADY_EXISTS` | `memberEmailAlreadyExistsError()` | `409` |
| `MEMBER_SUSPENDED`            | `memberSuspendedError()`          | `409` |
| `MEMBER_HAS_LOANS`            | `memberHasLoansError()`           | `409` |

### Codes du domaine loans

| Code                    | Fabrique associée            | HTTP  |
| ----------------------- | ---------------------------- | ----- |
| `LOAN_NOT_FOUND`        | `loanNotFoundError()`        | `404` |
| `LOAN_ALREADY_RETURNED` | `loanAlreadyReturnedError()` | `409` |
| `LOAN_ALREADY_ACTIVE`   | `loanAlreadyActiveError()`   | `409` |
| `LOAN_QUOTA_EXCEEDED`   | `loanQuotaExceededError()`   | `409` |
| `BOOK_UNAVAILABLE`      | `bookUnavailableError()`     | `409` |

### Convention de nommage

| Élément              | Motif                      | Exemple                   |
| -------------------- | -------------------------- | ------------------------- |
| Fichier de codes     | `<domaine>.error.codes.js` | `auth.error.codes.js`     |
| Fichier de fabriques | `<domaine>.errors.js`      | `auth.errors.js`          |
| Code d'erreur        | `<DOMAINE>_<RAISON>`       | `EMAIL_ALREADY_EXISTS`    |
| Fabrique             | `<raison>Error`            | `emailAlreadyExistsError` |
| Statut HTTP          | `<NOM>`                    | `CONFLICT`                |

## 6. Fabriques disponibles

```js
const errors = require("../errors");

// Transverses
throw errors.validationError("Les données sont invalides.");
throw errors.resourceNotFoundError("Utilisateur introuvable.");
throw errors.resourceAlreadyExistsError("Cette ressource existe déjà.");
throw errors.unauthorizedError();
throw errors.forbiddenError();
throw errors.tooManyRequestsError();
throw errors.serverError();

// Domaine auth
throw errors.emailAlreadyExistsError();
throw errors.invalidOtpError();
throw errors.otpExpiredError();
throw errors.otpMaxAttemptsReachedError();
throw errors.invalidCredentialsError();
throw errors.invalidCurrentPasswordError();
throw errors.passwordUnchangedError();
throw errors.emailNotVerifiedError();
throw errors.tokenVersionMismatchError();
throw errors.sessionNotFoundError();
throw errors.sessionExpiredError();
throw errors.sessionRevokedError();

// Domaine books
throw errors.bookNotFoundError();
throw errors.bookIsbnAlreadyExistsError();
throw errors.bookCopiesBelowLoanedError();
throw errors.bookHasLoansError();

// Domaine members
throw errors.memberNotFoundError();
throw errors.memberEmailAlreadyExistsError();
throw errors.memberSuspendedError();
throw errors.memberHasLoansError();

// Domaine loans
throw errors.loanNotFoundError();
throw errors.loanAlreadyReturnedError();
throw errors.loanAlreadyActiveError();
throw errors.loanQuotaExceededError();
throw errors.bookUnavailableError();
```

Chaque fabrique accepte, dans cet ordre :

1. un message personnalisé (facultatif) ;
2. un code d'erreur personnalisé (facultatif).

Exemple :

```js
throw errors.validationError(
  'Le champ "email" est invalide.',
  "INVALID_FORMAT",
);
```

## 7. Normalisation des erreurs techniques

`normalizeError()` intercepte les erreurs qui ne sont pas déjà des `AppError` :

| Origine | Condition                       | Résultat                       | HTTP  |
| ------- | ------------------------------- | ------------------------------ | ----- |
| Prisma  | `P2002` (violation d'unicité)   | `resourceAlreadyExistsError()` | `409` |
| Prisma  | `P2025` (enregistrement absent) | `resourceNotFoundError()`      | `404` |
| Prisma  | `P2003` (référence invalide)    | `validationError()`            | `400` |
| JWT     | `JsonWebTokenError`             | `unauthorizedError()`          | `401` |
| JWT     | `TokenExpiredError`             | `unauthorizedError()`          | `401` |

Une erreur inconnue est laissée telle quelle ; `errorHandler` la traite alors comme une erreur
serveur (`500`).

## 8. Réponse HTTP centralisée

`errorHandler` est le **seul** endroit qui écrit une réponse d'erreur :

```json
{
  "success": false,
  "statusCode": 400,
  "message": "L'email est requis.",
  "data": null
}
```

En développement (`NODE_ENV=development`), une clé `debug` est ajoutée :

```json
{
  "debug": {
    "code": "VALIDATION_ERROR",
    "timestamp": "2026-12-14T12:00:00.000Z",
    "path": "/api/v1/auth/register",
    "stack": "..."
  }
}
```

Comportements complémentaires :

- si les en-têtes ont déjà été envoyés, `errorHandler` délègue à `next(err)` ;
- une erreur non opérationnelle est journalisée avec `console.error` en développement ;
- le statut par défaut est `500` et le message par défaut `Erreur serveur interne.`.

## 9. Route inconnue

Le middleware `notFound` est monté **après** toutes les routes et **avant** `errorHandler`. Il crée
une `AppError` `404` avec le code `ROUTE_NOT_FOUND`, puis la confie à `next` :

```js
next(
  errors.resourceNotFoundError(
    "La ressource demandée est introuvable.",
    errors.ERROR_CODES.ROUTE_NOT_FOUND,
  ),
);
```

## 10. Ordre d'enregistrement dans Express

```js
// src/app.js
app.use("/api/v1", routes);

app.use(notFound);
app.use(errorHandler);
```

L'ordre est important :

1. les routes ;
2. `notFound` pour les chemins non reconnus ;
3. `errorHandler` en dernier, seul gestionnaire d'erreurs.

## 11. Utilisation dans les couches

| Couche         | Ce qu'elle fait                                            | Ce qu'elle ne fait pas                              |
| -------------- | ---------------------------------------------------------- | --------------------------------------------------- |
| `rules/`       | Lève une erreur typée si la règle métier échoue.           | Construire une réponse HTTP.                        |
| `services/`    | Laisse remonter les erreurs des règles et repositories.    | Attraper puis formater une réponse.                 |
| `controllers/` | Appelle le service et laisse remonter l'erreur via `next`. | Écrire `res.status(...).json(...)` pour une erreur. |
| `middlewares/` | Normalise (`errorNormalizer`) ou répond (`errorHandler`).  | Créer des erreurs métier.                           |

## 12. Tests existants

| Fichier                                              | Couverture                                                              |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| `tests/unit/errors/common.errors.test.js`            | Statuts, codes et messages par défaut (dont `TOO_MANY_REQUESTS`).       |
| `tests/unit/errors/auth.errors.test.js`              | Fabriques d'erreurs OTP, connexion, jetons et sessions du domaine auth. |
| `tests/unit/errors/book.errors.test.js`              | Fabriques d'erreurs du domaine books.                                   |
| `tests/unit/errors/member.errors.test.js`            | Fabriques d'erreurs du domaine members.                                 |
| `tests/unit/errors/loan.errors.test.js`              | Fabriques d'erreurs du domaine loans.                                   |
| `tests/unit/middleware/errorHandler.test.js`         | Réponse JSON, `debug`, log, `headersSent`.                              |
| `tests/unit/middleware/errorNormalizer.test.js`      | Prisma `P2002`/`P2025`/`P2003`, JWT, cas inconnus.                      |
| `tests/unit/middleware/notFound.test.js`             | Code `ROUTE_NOT_FOUND` et statut `404`.                                 |
| `tests/unit/middleware/rateLimit.middleware.test.js` | Dépassement du quota → `429 TOO_MANY_REQUESTS`.                         |
| `tests/integration/book.routes.test.js`              | Réponses HTTP et messages d'erreur `404`/`409` du domaine books.        |
| `tests/integration/member.routes.test.js`            | Réponses HTTP et messages d'erreur `404`/`409` du domaine members.      |
| `tests/integration/loan.routes.test.js`              | Réponses HTTP et messages d'erreur `400`/`404`/`409` du domaine loans.  |

## 13. Ajouter un domaine d'erreur

1. Créer `src/errors/codes/<domaine>.error.codes.js` et exporter un objet de codes stables.

```js
exports.LOAN_ERROR_CODES = {
  LOAN_NOT_FOUND: "LOAN_NOT_FOUND",
  BOOK_UNAVAILABLE: "BOOK_UNAVAILABLE",
};
```

2. L'agréger dans `src/errors/codes/index.js`.

3. Créer `src/errors/domains/<domaine>.errors.js` avec les fabriques correspondantes.

```js
const { createError } = require("../errorFactory.error");
const ERROR_CODES = require("../codes");
const { HTTP_STATUS } = require("../../constants");

exports.loanNotFoundError = (
  message = "Prêt introuvable.",
  errorCode = ERROR_CODES.LOAN_NOT_FOUND,
) => createError(message, HTTP_STATUS.NOT_FOUND, errorCode);
```

4. L'agréger dans `src/errors/domains/index.js`.

5. Si l'erreur vient d'une contrainte technique, ajouter la traduction dans
   `errorNormalizer.middleware.js`.

6. Ajouter un test unitaire de la fabrique dans `tests/unit/errors/`.

7. Mettre à jour `docs/errors/reference-erreurs.md` avec les nouveaux codes exposés au client.

## 14. Checklist

- [ ] Toute erreur applicative est une `AppError` avec un `errorCode` stable.
- [ ] Les couches métier ne construisent aucune réponse HTTP.
- [ ] Les erreurs techniques Prisma/JWT sont couvertes par `normalizeError`.
- [ ] Le nouveau code est ajouté au barrel `codes/index.js`.
- [ ] La fabrique est ajoutée au barrel `domains/index.js`.
- [ ] `notFound` reste monté avant `errorHandler`.
- [ ] Les tests d'erreur passent.
- [ ] La référence client (`docs/errors/reference-erreurs.md`) est à jour.
