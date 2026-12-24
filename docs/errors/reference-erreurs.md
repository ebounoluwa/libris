# ⚠️ Erreurs — Référence

[← Index global](../README.md)

---

## Format

Enveloppe commune à toutes les erreurs :

```json
{
  "success": false,
  "statusCode": 400,
  "message": "message lisible",
  "data": null
}
```

`data` reprend `AppError.data` lorsqu'une erreur porte des informations métier (par
exemple `{ "requiresNewCode": true }` pour les blocages OTP et reset token) ; sinon il
vaut `null`. Aucun champ `errorCode` global n'est ajouté à l'enveloppe HTTP : le code
reste disponible dans `debug` en développement.

En développement (`NODE_ENV=development`), une clé `debug` est ajoutée :

```json
{
  "debug": {
    "code": "VALIDATION_ERROR",
    "timestamp": "2026-12-06T12:00:00.000Z",
    "path": "/api/v1/auth/register",
    "stack": "..."
  }
}
```

---

## Codes partagés

| Code                      | HTTP  | Description                  |
| ------------------------- | ----- | ---------------------------- |
| `SERVER_ERROR`            | `500` | Erreur serveur interne.      |
| `VALIDATION_ERROR`        | `400` | Données invalides.           |
| `INVALID_FORMAT`          | `400` | Format de valeur invalide.   |
| `ROUTE_NOT_FOUND`         | `404` | Aucune route correspondante. |
| `RESOURCE_NOT_FOUND`      | `404` | Ressource introuvable.       |
| `RESOURCE_ALREADY_EXISTS` | `409` | Ressource déjà existante.    |
| `UNAUTHORIZED`            | `401` | Non authentifié.             |
| `FORBIDDEN`               | `403` | Accès interdit.              |
| `TOO_MANY_REQUESTS`       | `429` | Trop de requêtes par IP.     |

> Les codes propres à un domaine sont documentés dans
> `docs/api/<domaine>/99-annexes.md` (par exemple les codes de session
> `SESSION_NOT_FOUND`, `SESSION_EXPIRED`, `SESSION_REVOKED` et
> `INVALID_PASSWORD_RESET_TOKEN` dans les annexes auth).

---

## Codes du domaine books

| Code                       | HTTP  | Fabrique                       | Description                                             |
| -------------------------- | ----- | ------------------------------ | ------------------------------------------------------- |
| `BOOK_NOT_FOUND`           | `404` | `bookNotFoundError()`          | Aucun livre pour cet identifiant.                       |
| `BOOK_ISBN_ALREADY_EXISTS` | `409` | `bookIsbnAlreadyExistsError()` | Un livre avec cet ISBN existe déjà.                     |
| `BOOK_COPIES_BELOW_LOANED` | `409` | `bookCopiesBelowLoanedError()` | `copiesTotal` inférieur au nombre d'exemplaires prêtés. |
| `BOOK_HAS_LOANS`           | `409` | `bookHasLoansError()`          | Suppression refusée : des prêts référencent le livre.   |

Détail et messages exacts : [annexes Books](../api/books/99-annexes.md). Les fabriques
sont définies dans `src/errors/domains/book.errors.js` et exportées par le barrel
`src/errors/index.js`.

---

## Codes du domaine members

| Code                          | HTTP  | Fabrique                          | Description                                                                  |
| ----------------------------- | ----- | --------------------------------- | ---------------------------------------------------------------------------- |
| `MEMBER_NOT_FOUND`            | `404` | `memberNotFoundError()`           | Aucun membre pour cet identifiant.                                           |
| `MEMBER_EMAIL_ALREADY_EXISTS` | `409` | `memberEmailAlreadyExistsError()` | Un membre avec cet email existe déjà.                                        |
| `MEMBER_SUSPENDED`            | `409` | `memberSuspendedError()`          | Opération refusée car le membre est suspendu (renvoyé par le domaine Loans). |
| `MEMBER_HAS_LOANS`            | `409` | `memberHasLoansError()`           | Suppression refusée : des prêts référencent le membre.                       |

Détail et messages exacts : [annexes Members](../api/members/99-annexes.md). Les fabriques
sont définies dans `src/errors/domains/member.errors.js` et exportées par le barrel
`src/errors/index.js`.

---

## Codes du domaine loans

| Code                    | HTTP  | Fabrique                     | Description                                                                |
| ----------------------- | ----- | ---------------------------- | -------------------------------------------------------------------------- |
| `LOAN_NOT_FOUND`        | `404` | `loanNotFoundError()`        | Aucun prêt pour cet identifiant.                                           |
| `LOAN_ALREADY_RETURNED` | `409` | `loanAlreadyReturnedError()` | Retour sur un prêt déjà rendu (ou retour concurrent non abouti).           |
| `LOAN_ALREADY_ACTIVE`   | `409` | `loanAlreadyActiveError()`   | Ce membre a déjà un prêt `ACTIVE` ou `OVERDUE` pour ce livre.              |
| `LOAN_QUOTA_EXCEEDED`   | `409` | `loanQuotaExceededError()`   | Quota maximal de prêts `ACTIVE`/`OVERDUE` atteint pour ce membre.          |
| `BOOK_UNAVAILABLE`      | `409` | `bookUnavailableError()`     | Aucun exemplaire disponible (ou réservation transactionnelle concurrente). |

Détail et messages exacts : [annexes Loans](../api/loans/99-annexes.md). Les fabriques
sont définies dans `src/errors/domains/loan.errors.js` et exportées par le barrel
`src/errors/index.js`. Le domaine réutilise aussi `BOOK_NOT_FOUND`, `MEMBER_NOT_FOUND`
et `MEMBER_SUSPENDED`.

---

## Traduction des erreurs techniques

Le middleware `errorNormalizer` convertit les erreurs techniques avant la
réponse HTTP :

| Origine | Condition             | Code applicatif           | HTTP  |
| ------- | --------------------- | ------------------------- | ----- |
| Prisma  | `P2002` (unicité)     | `RESOURCE_ALREADY_EXISTS` | `409` |
| Prisma  | `P2025` (introuvable) | `RESOURCE_NOT_FOUND`      | `404` |
| Prisma  | `P2003` (référence)   | `VALIDATION_ERROR`        | `400` |
| JWT     | `JsonWebTokenError`   | `UNAUTHORIZED`            | `401` |
| JWT     | `TokenExpiredError`   | `UNAUTHORIZED`            | `401` |

---

## Comportement

- Les couches métier **lèvent** des erreurs (`AppError`) ; elles ne construisent
  jamais de réponse HTTP.
- Seul le middleware `errorHandler` traduit une erreur en réponse.
- Les erreurs inattendues sont journalisées en développement.

---

## 🔗 Liens Utiles

- [Conventions](../api/conventions.md)
- [Index global](../README.md)

---

**Dernière mise à jour** : 24 décembre 2026
