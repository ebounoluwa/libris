# 🔄 Prêts

[← Retour à l'index du domaine](./README.md) | [Annexes →](./99-annexes.md)

---

## Vue d'ensemble

Le domaine Loans expose l'emprunt, le retour et le suivi des prêts pour le personnel de
la bibliothèque. Toutes les routes sont protégées par la chaîne
`authenticate` → `verifyUserExists` → `verifySession` → `authorize("ADMIN", "LIBRARIAN")`
(middleware `staffAccess`) : un access token valide lié à un utilisateur et une session
persistée active sont requis, et seuls les rôles `ADMIN` et `LIBRARIAN` sont autorisés.

| Endpoint                        | Accès                | Rôle                                         |
| ------------------------------- | -------------------- | -------------------------------------------- |
| `POST /api/v1/loans`            | `ADMIN`, `LIBRARIAN` | Emprunter un livre pour un membre            |
| `POST /api/v1/loans/:id/return` | `ADMIN`, `LIBRARIAN` | Enregistrer le retour d'un prêt              |
| `GET /api/v1/loans`             | `ADMIN`, `LIBRARIAN` | Lister, filtrer et paginer les prêts         |
| `GET /api/v1/loans/:id`         | `ADMIN`, `LIBRARIAN` | Consulter le détail d'un prêt                |
| `GET /api/v1/members/:id/loans` | `ADMIN`, `LIBRARIAN` | Consulter l'historique des prêts d'un membre |

Toutes les réponses suivent l'enveloppe commune décrite dans les
[conventions](../../api/conventions.md). Les erreurs d'authentification et
d'autorisation sont décrites dans la [référence des erreurs](../../errors/reference-erreurs.md).

La projection `LOAN_VIEW` renvoie les champs du prêt, le livre en résumé
(`book: { id, title, author, isbn }`) et le membre en résumé
(`member: { id, name, email }`). Les montants `fineAmount` sont renvoyés en chaîne
décimale à 2 décimales (ex. `"0.00"`, `"1.50"`), formatés par les contrôleurs avec
`utils.formatMoney`.

---

## 1.1 Emprunter un livre

**POST** `/api/v1/loans`

Crée un prêt `ACTIVE`, calcule l'échéance et décrémente le stock disponible du livre.

### Requête

```json
{
  "bookId": "0f8fad5b-d9cb-469f-a165-70867728950e",
  "memberId": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc"
}
```

| Champ      | Type   | Requis | Validation |
| ---------- | ------ | ------ | ---------- |
| `bookId`   | string | ✅     | UUID v4    |
| `memberId` | string | ✅     | UUID v4    |

- Un champ inconnu ou une valeur non conforme est refusé avec `400 VALIDATION_ERROR`.

### Réponse

**✅ 201 Created**

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Prêt créé avec succès.",
  "data": {
    "id": "5c9d7f0a-2b1e-4f3a-8c6d-0123456789ab",
    "bookId": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "memberId": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc",
    "status": "ACTIVE",
    "borrowedAt": "2026-12-24T10:00:00.000Z",
    "dueAt": "2027-01-07T10:00:00.000Z",
    "returnedAt": null,
    "fineAmount": "0.00",
    "book": {
      "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
      "title": "Clean Code",
      "author": "Robert C. Martin",
      "isbn": "9780132350884"
    },
    "member": {
      "id": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc",
      "name": "Grace Hopper",
      "email": "grace@example.com"
    },
    "createdAt": "2026-12-24T10:00:00.000Z",
    "updatedAt": "2026-12-24T10:00:00.000Z"
  }
}
```

`data` utilise la projection `LOAN_VIEW`.

**❌ Erreurs**

| Code HTTP | Code                                     | Description                                                           |
| --------- | ---------------------------------------- | --------------------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`                       | Corps invalide (`bookId`/`memberId` absents ou non UUID v4)           |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides                                            |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                                                     |
| 404       | `MEMBER_NOT_FOUND`                       | Membre inconnu                                                        |
| 404       | `BOOK_NOT_FOUND`                         | Livre inconnu                                                         |
| 409       | `MEMBER_SUSPENDED`                       | Membre suspendu                                                       |
| 409       | `LOAN_ALREADY_ACTIVE`                    | Le membre a déjà un prêt `ACTIVE` ou `OVERDUE` pour ce livre          |
| 409       | `LOAN_QUOTA_EXCEEDED`                    | Quota maximal de prêts `ACTIVE`/`OVERDUE` atteint pour ce membre      |
| 409       | `BOOK_UNAVAILABLE`                       | Aucun exemplaire disponible (y compris échec de réservation atomique) |

### Règles

Les vérifications s'appliquent dans cet ordre :

1. Le membre existe → sinon `MEMBER_NOT_FOUND` (`404`).
2. Le membre est `ACTIVE` → sinon `MEMBER_SUSPENDED` (`409`).
3. Le livre existe → sinon `BOOK_NOT_FOUND` (`404`).
4. Le membre n'a pas déjà un prêt `ACTIVE` ou `OVERDUE` pour ce même livre → sinon
   `LOAN_ALREADY_ACTIVE` (`409`).
5. Le membre a moins de `LOAN_MAX_ACTIVE_PER_MEMBER` prêts `ACTIVE` ou `OVERDUE` → sinon
   `LOAN_QUOTA_EXCEEDED` (`409`).
6. Le livre a `copiesAvailable > 0` → sinon `BOOK_UNAVAILABLE` (`409`).
7. Le payload est assemblé avec `status: "ACTIVE"`, `borrowedAt = now`,
   `dueAt = now + LOAN_DURATION_DAYS` et `fineAmount = 0`.
8. Dans une transaction Prisma, le stock est décrémenté conditionnellement
   (`updateMany` avec `copiesAvailable > 0`). Si aucun exemplaire n'a été réservé, la
   transaction retourne `null` et le service lève `BOOK_UNAVAILABLE` ; sinon le prêt est
   créé avec `LOAN_VIEW`. Deux emprunts concurrents sur le dernier exemplaire ne peuvent
   pas réussir ensemble.

---

## 1.2 Enregistrer un retour

**POST** `/api/v1/loans/:id/return`

Enregistre le retour effectif du prêt, calcule l'amende éventuelle et restaure le stock.

### Requête

| Param | Type   | Requis | Validation |
| ----- | ------ | ------ | ---------- |
| `id`  | string | ✅     | UUID v4    |

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Retour du prêt enregistré avec succès.",
  "data": {
    "id": "5c9d7f0a-2b1e-4f3a-8c6d-0123456789ab",
    "bookId": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "memberId": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc",
    "status": "RETURNED",
    "borrowedAt": "2026-12-01T10:00:00.000Z",
    "dueAt": "2026-12-15T10:00:00.000Z",
    "returnedAt": "2026-12-24T10:00:00.000Z",
    "fineAmount": "4.50",
    "book": {
      "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
      "title": "Clean Code",
      "author": "Robert C. Martin",
      "isbn": "9780132350884"
    },
    "member": {
      "id": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc",
      "name": "Grace Hopper",
      "email": "grace@example.com"
    },
    "createdAt": "2026-12-01T10:00:00.000Z",
    "updatedAt": "2026-12-24T10:00:00.000Z"
  }
}
```

**❌ Erreurs**

| Code HTTP | Code                                     | Description                                        |
| --------- | ---------------------------------------- | -------------------------------------------------- |
| 400       | `VALIDATION_ERROR`                       | Identifiant qui n'est pas un UUID v4               |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides                         |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                                  |
| 404       | `LOAN_NOT_FOUND`                         | Aucun prêt pour cet identifiant                    |
| 409       | `LOAN_ALREADY_RETURNED`                  | Le prêt est déjà `RETURNED` (ou retour concurrent) |

### Règles

1. Le prêt est chargé ; absent → `LOAN_NOT_FOUND` (`404`).
2. Le prêt ne doit pas déjà être `RETURNED` → sinon `LOAN_ALREADY_RETURNED` (`409`).
3. Le retard est calculé à partir de `dueAt` et de `now` : si `now <= dueAt`, l'amende
   vaut `0` ; sinon `jours = ceil((now - dueAt) / 24 h)` et
   `fineAmount = roundMoney(jours × FINE_PER_DAY)`. Le calcul ne dépend pas du statut :
   un prêt encore `ACTIVE` dont l'échéance est dépassée est bien amendé.
4. Dans une transaction Prisma :
   - le prêt est mis à jour avec `status: "RETURNED"`, `returnedAt = now` et
     `fineAmount` (un retour concurrent échoue si le prêt n'est plus retournable) ;
   - le stock du livre est incrémenté de 1 sans dépasser `copiesTotal`
     (`copiesAvailable < copiesTotal`).
5. La réponse renvoie le prêt avec `LOAN_VIEW` et `fineAmount` formaté à 2 décimales.

---

## 1.3 Lister les prêts

**GET** `/api/v1/loans`

Renvoie une page de prêts triée par `borrowedAt` décroissant.

### Requête

| Param      | Type    | Requis | Défaut | Validation / comportement                               |
| ---------- | ------- | ------ | ------ | ------------------------------------------------------- |
| `page`     | integer | non    | `1`    | Entier ≥ 1                                              |
| `limit`    | integer | non    | `20`   | Entier entre 1 et 100                                   |
| `status`   | string  | non    | —      | `ACTIVE`, `RETURNED` ou `OVERDUE` (sensible à la casse) |
| `memberId` | string  | non    | —      | UUID v4                                                 |
| `bookId`   | string  | non    | —      | UUID v4                                                 |

- Les chaînes de query sont converties par Joi (`"1"` → `1`).
- Les filtres fournis sont combinés avec un `AND` implicite.
- Un paramètre inconnu ou invalide est refusé avec `400 VALIDATION_ERROR`.

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Liste des prêts récupérée avec succès.",
  "data": {
    "items": [
      {
        "id": "5c9d7f0a-2b1e-4f3a-8c6d-0123456789ab",
        "bookId": "0f8fad5b-d9cb-469f-a165-70867728950e",
        "memberId": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc",
        "status": "RETURNED",
        "borrowedAt": "2026-12-01T10:00:00.000Z",
        "dueAt": "2026-12-15T10:00:00.000Z",
        "returnedAt": "2026-12-24T10:00:00.000Z",
        "fineAmount": "4.50",
        "book": {
          "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
          "title": "Clean Code",
          "author": "Robert C. Martin",
          "isbn": "9780132350884"
        },
        "member": {
          "id": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc",
          "name": "Grace Hopper",
          "email": "grace@example.com"
        },
        "createdAt": "2026-12-01T10:00:00.000Z",
        "updatedAt": "2026-12-24T10:00:00.000Z"
      }
    ],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

| Champ             | Type    | Description                                     |
| ----------------- | ------- | ----------------------------------------------- |
| `items`           | array   | Page courante de prêts (`LOAN_VIEW`)            |
| `meta.page`       | integer | Page demandée                                   |
| `meta.limit`      | integer | Taille de page                                  |
| `meta.total`      | integer | Nombre total de prêts correspondant aux filtres |
| `meta.totalPages` | integer | `ceil(total / limit)`, `0` si la liste est vide |

**❌ Erreurs**

| Code HTTP | Code                                     | Description                                                  |
| --------- | ---------------------------------------- | ------------------------------------------------------------ |
| 400       | `VALIDATION_ERROR`                       | Query invalide (`page`, `limit`, `status`, filtres, inconnu) |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides                                   |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                                            |

### Règles

1. Les filtres `status`, `memberId` et `bookId` sont ajoutés à `where` uniquement s'ils
   sont fournis.
2. Le tri est `borrowedAt` décroissant ; `skip = (page - 1) * limit` et `take = limit`.
3. `findLoans` et `countLoans` reçoivent le même `where`, et `page`/`limit` sont
   normalisés par le helper de pagination.

---

## 1.4 Détail d'un prêt

**GET** `/api/v1/loans/:id`

Renvoie la projection complète d'un prêt.

### Requête

| Param | Type   | Requis | Validation |
| ----- | ------ | ------ | ---------- |
| `id`  | string | ✅     | UUID v4    |

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Prêt récupéré avec succès.",
  "data": {
    "id": "5c9d7f0a-2b1e-4f3a-8c6d-0123456789ab",
    "bookId": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "memberId": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc",
    "status": "OVERDUE",
    "borrowedAt": "2026-12-01T10:00:00.000Z",
    "dueAt": "2026-12-15T10:00:00.000Z",
    "returnedAt": null,
    "fineAmount": "0.00",
    "book": {
      "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
      "title": "Clean Code",
      "author": "Robert C. Martin",
      "isbn": "9780132350884"
    },
    "member": {
      "id": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc",
      "name": "Grace Hopper",
      "email": "grace@example.com"
    },
    "createdAt": "2026-12-01T10:00:00.000Z",
    "updatedAt": "2026-12-22T10:00:00.000Z"
  }
}
```

`data` utilise la projection `LOAN_VIEW`.

**❌ Erreurs**

| Code HTTP | Code                                     | Description                          |
| --------- | ---------------------------------------- | ------------------------------------ |
| 400       | `VALIDATION_ERROR`                       | Identifiant qui n'est pas un UUID v4 |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides           |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                    |
| 404       | `LOAN_NOT_FOUND`                         | Aucun prêt pour cet identifiant      |

---

## 1.5 Historique des prêts d'un membre

**GET** `/api/v1/members/:id/loans`

Renvoie une page de prêts appartenant au membre indiqué, triée par `borrowedAt`
décroissant. La route est déclarée dans `member.routes.js` et branchée sur le contrôleur
Members (`member.controller.js` → `listMemberLoans`).

### Requête

| Param    | Type    | Requis | Défaut | Validation / comportement                               |
| -------- | ------- | ------ | ------ | ------------------------------------------------------- |
| `id`     | string  | ✅     | —      | UUID v4 du membre                                       |
| `page`   | integer | non    | `1`    | Entier ≥ 1                                              |
| `limit`  | integer | non    | `20`   | Entier entre 1 et 100                                   |
| `status` | string  | non    | —      | `ACTIVE`, `RETURNED` ou `OVERDUE` (sensible à la casse) |

- `memberId` est imposé par le paramètre de route : les filtres `memberId` et `bookId`
  sont refusés dans la query avec `400 VALIDATION_ERROR`.

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Historique des prêts du membre récupéré avec succès.",
  "data": {
    "items": [
      {
        "id": "5c9d7f0a-2b1e-4f3a-8c6d-0123456789ab",
        "bookId": "0f8fad5b-d9cb-469f-a165-70867728950e",
        "memberId": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc",
        "status": "RETURNED",
        "borrowedAt": "2026-12-01T10:00:00.000Z",
        "dueAt": "2026-12-15T10:00:00.000Z",
        "returnedAt": "2026-12-24T10:00:00.000Z",
        "fineAmount": "4.50",
        "book": {
          "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
          "title": "Clean Code",
          "author": "Robert C. Martin",
          "isbn": "9780132350884"
        },
        "member": {
          "id": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc",
          "name": "Grace Hopper",
          "email": "grace@example.com"
        },
        "createdAt": "2026-12-01T10:00:00.000Z",
        "updatedAt": "2026-12-24T10:00:00.000Z"
      }
    ],
    "meta": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

**❌ Erreurs**

| Code HTTP | Code                                     | Description                                                                  |
| --------- | ---------------------------------------- | ---------------------------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`                       | UUID invalide ou query invalide (`page`, `limit`, `status`, filtre interdit) |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides                                                   |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                                                            |
| 404       | `MEMBER_NOT_FOUND`                       | Membre inconnu                                                               |

### Règles

1. Le membre est chargé avec `MEMBER_SUMMARY_VIEW` ; absent → `MEMBER_NOT_FOUND` (`404`).
2. La liste est construite par le helper des prêts avec `memberId` imposé et les filtres
   `page`, `limit`, `status` validés par `loanHistoryQuerySchema`.
3. Les mêmes règles de tri, pagination et filtrage que `GET /api/v1/loans` s'appliquent.

---

## 1.6 Bascule automatique en `OVERDUE`

Traitement dédié destiné à être planifié (cron quotidien) :

```bash
npm run loans:mark-overdue
```

- Le script `scripts/markOverdueLoans.js` appelle `services.markOverdueLoans()`.
- Le repository exécute une mise à jour en masse : tous les prêts `ACTIVE` dont
  `dueAt < now` passent en `OVERDUE`, et le nombre de prêts mis à jour est retourné.
- Le script journalise `Prêts passés en OVERDUE : <nombre>`, se déconnecte de Prisma dans
  tous les cas et positionne `process.exitCode = 1` en cas d'échec.
- Le statut `OVERDUE` est utilisé pour la visibilité et les filtres ; il ne bloque ni le
  retour ni les règles d'emprunt (un prêt `OVERDUE` compte dans le quota et empêche un
  doublon pour le même livre).

---

## 1.7 Traitement interne

```text
route → staffAccess (authenticate → verifyUserExists → verifySession → authorize)
      → validator → controller → service → helper → rules/repositories → Prisma
```

1. **route** déclare le chemin, `staffAccess`, les validateurs Joi (`params`, `query` ou
   `body`) et le contrôleur du domaine (`loan.controller` pour `/loans`, `member.controller`
   pour `/members/:id/loans`).
2. **validator** valide et normalise les entrées (`bookId`, `memberId`, pagination, UUID,
   statut) avant le contrôleur.
3. **controller** lit `req.query`, `req.params.id` ou `req.body`, appelle le service,
   formate `fineAmount` via `utils.formatMoney` et écrit l'enveloppe HTTP (`200` ou `201`).
4. **service** orchestre linéairement les appels, sans condition ni accès Prisma.
5. **helper** prépare la création et le retour, calcule l'échéance et l'amende, construit
   les filtres de liste et vérifie l'existence du prêt ou du membre ; **rules** portent les
   vérifications pures (`ensureMemberActive`, `ensureNoActiveLoan`,
   `ensureLoanQuotaAvailable`, `ensureBookAvailable`, `ensureLoanReturnable`,
   `ensureBookReserved`, `ensureLoanReturnCompleted`, etc.).
6. **builder** assemble les payloads Prisma de création et de retour ; **repository** est
   la seule couche à importer `lib/prisma` et porte les transactions Prisma liées au stock
   et au prêt.
7. **views** définissent `LOAN_VIEW` (projection complète avec `BOOK_SUMMARY_VIEW` et
   `MEMBER_SUMMARY_VIEW`).
8. **utils** fournissent `addDays`, `diffInDaysCeil`, `roundMoney` et `formatMoney`.

---

## 🔗 Liens Utiles

- [Index du domaine](./README.md)
- [Guide du domaine](./GUIDE.md)
- [Annexes du domaine](./99-annexes.md)
- [Référence des erreurs](../../errors/reference-erreurs.md)
- [Index global](../../README.md)

---

**Dernière mise à jour** : 24 décembre 2026
