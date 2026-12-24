# 👥 Annexes — Members

[← Retour aux membres](./01-membres.md) | [Index du domaine](./README.md)

---

## Codes d'erreur du domaine

| Code                          | HTTP  | Message                                                     | Cas                                                                          |
| ----------------------------- | ----- | ----------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `MEMBER_NOT_FOUND`            | `404` | `Membre introuvable.`                                       | Aucun membre pour cet identifiant.                                           |
| `MEMBER_EMAIL_ALREADY_EXISTS` | `409` | `Un membre avec cet email existe déjà.`                     | Email déjà utilisé par un autre membre.                                      |
| `MEMBER_SUSPENDED`            | `409` | `Ce membre est suspendu.`                                   | Opération refusée car le membre est suspendu (renvoyé par le domaine Loans). |
| `MEMBER_HAS_LOANS`            | `409` | `Suppression impossible : des prêts référencent ce membre.` | Suppression refusée : des prêts référencent le membre.                       |

### Fabriques associées

| Code                          | Fabrique                          | Fichier                               |
| ----------------------------- | --------------------------------- | ------------------------------------- |
| `MEMBER_NOT_FOUND`            | `memberNotFoundError()`           | `src/errors/domains/member.errors.js` |
| `MEMBER_EMAIL_ALREADY_EXISTS` | `memberEmailAlreadyExistsError()` | `src/errors/domains/member.errors.js` |
| `MEMBER_SUSPENDED`            | `memberSuspendedError()`          | `src/errors/domains/member.errors.js` |
| `MEMBER_HAS_LOANS`            | `memberHasLoansError()`           | `src/errors/domains/member.errors.js` |

> `MEMBER_SUSPENDED` est renvoyé par le domaine Loans lorsqu'un emprunt est tenté pour un
> membre suspendu ; les routes Members actuelles ne le renvoient pas.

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
| `RESOURCE_ALREADY_EXISTS`  | `409` | Contrainte d'unicité Prisma (`P2002`) sur l'email en cas de course concurrente.    |
| `RESOURCE_NOT_FOUND`       | `404` | Enregistrement introuvable côté Prisma (`P2025`) lors d'une opération concurrente. |

L'enveloppe, les codes partagés et les traductions Prisma/JWT sont décrits dans
la [référence des erreurs](../../errors/reference-erreurs.md).

---

## Headers et conventions

Voir les [conventions de l'API](../../api/conventions.md).

---

## 🔗 Liens Utiles

- [Membres](./01-membres.md)
- [Index du domaine](./README.md)
- [Référence des erreurs](../../errors/reference-erreurs.md)
- [Conventions](../../api/conventions.md)

---

**Dernière mise à jour** : 24 décembre 2026
