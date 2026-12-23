# 📚 Annexes — Books

[← Retour au catalogue des livres](./01-catalogue.md) | [Index du domaine](./README.md)

---

## Codes d'erreur du domaine

| Code                       | HTTP  | Message                                                                                    | Cas                                                     |
| -------------------------- | ----- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| `BOOK_NOT_FOUND`           | `404` | `Livre introuvable.`                                                                       | Aucun livre pour cet identifiant.                       |
| `BOOK_ISBN_ALREADY_EXISTS` | `409` | `Un livre avec cet ISBN existe déjà.`                                                      | ISBN déjà présent dans le catalogue.                    |
| `BOOK_COPIES_BELOW_LOANED` | `409` | `Le nombre total d'exemplaires ne peut pas être inférieur au nombre d'exemplaires prêtés.` | `copiesTotal` inférieur au nombre d'exemplaires prêtés. |
| `BOOK_HAS_LOANS`           | `409` | `Suppression impossible : des prêts référencent ce livre.`                                 | Suppression refusée : des prêts référencent le livre.   |

### Fabriques associées

| Code                       | Fabrique                       | Fichier                             |
| -------------------------- | ------------------------------ | ----------------------------------- |
| `BOOK_NOT_FOUND`           | `bookNotFoundError()`          | `src/errors/domains/book.errors.js` |
| `BOOK_ISBN_ALREADY_EXISTS` | `bookIsbnAlreadyExistsError()` | `src/errors/domains/book.errors.js` |
| `BOOK_COPIES_BELOW_LOANED` | `bookCopiesBelowLoanedError()` | `src/errors/domains/book.errors.js` |
| `BOOK_HAS_LOANS`           | `bookHasLoansError()`          | `src/errors/domains/book.errors.js` |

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
| `RESOURCE_ALREADY_EXISTS`  | `409` | Contrainte d'unicité Prisma (`P2002`) sur l'ISBN en cas de course concurrente.     |
| `RESOURCE_NOT_FOUND`       | `404` | Enregistrement introuvable côté Prisma (`P2025`) lors d'une opération concurrente. |

L'enveloppe, les codes partagés et les traductions Prisma/JWT sont décrits dans
la [référence des erreurs](../../errors/reference-erreurs.md).

---

## Headers et conventions

Voir les [conventions de l'API](../../api/conventions.md).

---

## 🔗 Liens Utiles

- [Catalogue des livres](./01-catalogue.md)
- [Index du domaine](./README.md)
- [Référence des erreurs](../../errors/reference-erreurs.md)
- [Conventions](../../api/conventions.md)

---

**Dernière mise à jour** : 23 décembre 2026
