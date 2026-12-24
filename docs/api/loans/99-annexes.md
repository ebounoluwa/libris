# 🔄 Annexes — Loans

[← Retour aux prêts](./01-prets.md) | [Index du domaine](./README.md)

---

## Codes d'erreur du domaine

| Code                    | HTTP  | Message                                                 | Cas                                                                                     |
| ----------------------- | ----- | ------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `LOAN_NOT_FOUND`        | `404` | `Prêt introuvable.`                                     | Aucun prêt pour cet identifiant.                                                        |
| `LOAN_ALREADY_RETURNED` | `409` | `Ce prêt a déjà été retourné.`                          | Retour sur un prêt déjà `RETURNED` ou retour non complété en cas de course concurrente. |
| `LOAN_ALREADY_ACTIVE`   | `409` | `Ce membre a déjà un prêt actif pour ce livre.`         | Un prêt `ACTIVE` ou `OVERDUE` existe déjà pour ce couple membre/livre.                  |
| `LOAN_QUOTA_EXCEEDED`   | `409` | `Quota maximal de prêts actifs atteint pour ce membre.` | Le membre a atteint `LOAN_MAX_ACTIVE_PER_MEMBER` prêts `ACTIVE`/`OVERDUE`.              |
| `BOOK_UNAVAILABLE`      | `409` | `Aucun exemplaire disponible pour ce livre.`            | `copiesAvailable <= 0` ou décrément transactionnel concurrent échoué.                   |

### Fabriques associées

| Code                    | Fabrique                     | Fichier                             |
| ----------------------- | ---------------------------- | ----------------------------------- |
| `LOAN_NOT_FOUND`        | `loanNotFoundError()`        | `src/errors/domains/loan.errors.js` |
| `LOAN_ALREADY_RETURNED` | `loanAlreadyReturnedError()` | `src/errors/domains/loan.errors.js` |
| `LOAN_ALREADY_ACTIVE`   | `loanAlreadyActiveError()`   | `src/errors/domains/loan.errors.js` |
| `LOAN_QUOTA_EXCEEDED`   | `loanQuotaExceededError()`   | `src/errors/domains/loan.errors.js` |
| `BOOK_UNAVAILABLE`      | `bookUnavailableError()`     | `src/errors/domains/loan.errors.js` |

---

## Codes réutilisés d'autres domaines

| Code               | HTTP  | Origine | Cas dans le domaine Loans                    |
| ------------------ | ----- | ------- | -------------------------------------------- |
| `MEMBER_NOT_FOUND` | `404` | Members | Emprunt ou historique d'un membre inconnu.   |
| `MEMBER_SUSPENDED` | `409` | Members | Emprunt refusé car le membre est suspendu.   |
| `BOOK_NOT_FOUND`   | `404` | Books   | Emprunt d'un livre inconnu.                  |
| `VALIDATION_ERROR` | `400` | Common  | Corps, query ou paramètre de route invalide. |

---

## Codes partagés rencontrés

| Code                       | HTTP  | Cas                                                                                |
| -------------------------- | ----- | ---------------------------------------------------------------------------------- |
| `VALIDATION_ERROR`         | `400` | Corps, query ou paramètre de route invalide.                                       |
| `TOKEN_INVALID_OR_EXPIRED` | `401` | Access token absent, invalide, expiré ou incomplet.                                |
| `INVALID_TOKEN_TYPE`       | `401` | Type de jeton incorrect.                                                           |
| `TOKEN_VERSION_MISMATCH`   | `401` | Version de jeton obsolète.                                                         |
| `UNAUTHORIZED`             | `401` | Utilisateur introuvable.                                                           |
| `SESSION_NOT_FOUND`        | `401` | Session utilisateur absente de la base.                                            |
| `SESSION_EXPIRED`          | `401` | Session utilisateur expirée.                                                       |
| `SESSION_REVOKED`          | `401` | Session utilisateur révoquée.                                                      |
| `FORBIDDEN`                | `403` | Rôle insuffisant : seuls `ADMIN` et `LIBRARIAN` sont autorisés.                    |
| `RESOURCE_NOT_FOUND`       | `404` | Enregistrement introuvable côté Prisma (`P2025`) lors d'une opération concurrente. |
| `RESOURCE_ALREADY_EXISTS`  | `409` | Contrainte d'unicité Prisma (`P2002`) lors d'une opération concurrente.            |

L'enveloppe, les codes partagés et les traductions Prisma/JWT sont décrits dans
la [référence des erreurs](../../errors/reference-erreurs.md).

---

## Headers et conventions

Voir les [conventions de l'API](../../api/conventions.md).

---

## 🔗 Liens Utiles

- [Prêts](./01-prets.md)
- [Index du domaine](./README.md)
- [Référence des erreurs](../../errors/reference-erreurs.md)
- [Conventions](../../api/conventions.md)

---

**Dernière mise à jour** : 24 décembre 2026
