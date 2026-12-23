# 📚 Catalogue des livres

[← Retour à l'index du domaine](./README.md) | [Annexes →](./99-annexes.md)

---

## Vue d'ensemble

Le domaine Books expose le CRUD du catalogue des livres pour le personnel de la
bibliothèque. Toutes les routes sont protégées par la chaîne
`authenticate` → `verifyUserExists` → `verifySession` → `authorize("ADMIN", "LIBRARIAN")` :
un access token valide lié à un utilisateur et une session persistée active sont requis,
et seuls les rôles `ADMIN` et `LIBRARIAN` sont autorisés.

| Endpoint                   | Accès                | Rôle                                     |
| -------------------------- | -------------------- | ---------------------------------------- |
| `GET /api/v1/books`        | `ADMIN`, `LIBRARIAN` | Lister, rechercher et paginer les livres |
| `GET /api/v1/books/:id`    | `ADMIN`, `LIBRARIAN` | Consulter le détail d'un livre           |
| `POST /api/v1/books`       | `ADMIN`, `LIBRARIAN` | Créer un livre                           |
| `PATCH /api/v1/books/:id`  | `ADMIN`, `LIBRARIAN` | Mettre à jour partiellement un livre     |
| `DELETE /api/v1/books/:id` | `ADMIN`, `LIBRARIAN` | Supprimer un livre sans prêt associé     |

Toutes les réponses suivent l'enveloppe commune décrite dans les
[conventions](../../api/conventions.md). Les erreurs d'authentification et
d'autorisation sont décrites dans la [référence des erreurs](../../errors/reference-erreurs.md).

---

## 1.1 Lister les livres

**GET** `/api/v1/books`

Renvoie une page de livres triée par `title` croissant.

### Requête

| Param       | Type    | Requis | Défaut | Validation / comportement                                     |
| ----------- | ------- | ------ | ------ | ------------------------------------------------------------- |
| `page`      | integer | non    | `1`    | Entier ≥ 1                                                    |
| `limit`     | integer | non    | `20`   | Entier entre 1 et 100                                         |
| `search`    | string  | non    | —      | Recherche insensible à la casse sur `title`, `author`, `isbn` |
| `available` | boolean | non    | —      | `true` : uniquement les livres avec `copiesAvailable > 0`     |

- Les chaînes de query sont converties par Joi (`"1"` → `1`, `"true"` → `true`).
- `search` est nettoyé (`trim`) ; une valeur vide n'applique aucun filtre.
- `available=false` ou absent n'applique aucun filtre de disponibilité.
- Un paramètre inconnu ou invalide est refusé avec `400 VALIDATION_ERROR`.

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Liste des livres récupérée avec succès.",
  "data": {
    "items": [
      {
        "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
        "title": "Clean Code",
        "author": "Robert C. Martin",
        "isbn": "9780132350884",
        "copiesTotal": 3,
        "copiesAvailable": 2,
        "createdAt": "2026-12-23T10:00:00.000Z",
        "updatedAt": "2026-12-23T10:00:00.000Z"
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

| Champ                     | Type    | Description                                      |
| ------------------------- | ------- | ------------------------------------------------ |
| `items`                   | array   | Page courante de livres (`BOOK_VIEW`)            |
| `items[].id`              | string  | UUID du livre                                    |
| `items[].title`           | string  | Titre                                            |
| `items[].author`          | string  | Auteur                                           |
| `items[].isbn`            | string  | ISBN normalisé                                   |
| `items[].copiesTotal`     | integer | Nombre total d'exemplaires                       |
| `items[].copiesAvailable` | integer | Nombre d'exemplaires disponibles (`0` à total)   |
| `items[].createdAt`       | string  | Date de création (ISO 8601)                      |
| `items[].updatedAt`       | string  | Date de mise à jour (ISO 8601)                   |
| `meta.page`               | integer | Page demandée                                    |
| `meta.limit`              | integer | Taille de page                                   |
| `meta.total`              | integer | Nombre total de livres correspondant aux filtres |
| `meta.totalPages`         | integer | `ceil(total / limit)`, `0` si la liste est vide  |

**❌ Erreurs**

| Code HTTP | Code                         | Description                                                      |
| --------- | ---------------------------- | ---------------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`           | Query invalide (`page`, `limit`, `available`, paramètre inconnu) |
| 401       | `TOKEN_INVALID_OR_EXPIRED`   | Access token absent, invalide, expiré ou incomplet               |
| 401       | `SESSION_*` / `UNAUTHORIZED` | Session absente, expirée, révoquée ou utilisateur introuvable    |
| 403       | `FORBIDDEN`                  | Rôle non autorisé                                                |

### Règles

1. Si `search` est fourni, un filtre `OR` est construit sur `title`, `author` et `isbn`
   avec `contains` et `mode: "insensitive"`.
2. Si `available === true`, le filtre `copiesAvailable > 0` est ajouté.
3. Le tri est `title` croissant ; `skip = (page - 1) * limit` et `take = limit`.
4. `findBooks` et `countBooks` reçoivent le même `where` pour que `meta.total` reste
   cohérent avec la page.

---

## 1.2 Détail d'un livre

**GET** `/api/v1/books/:id`

Renvoie la projection complète d'un livre.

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
  "message": "Livre récupéré avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "title": "Clean Code",
    "author": "Robert C. Martin",
    "isbn": "9780132350884",
    "copiesTotal": 3,
    "copiesAvailable": 2,
    "createdAt": "2026-12-23T10:00:00.000Z",
    "updatedAt": "2026-12-23T10:00:00.000Z"
  }
}
```

`data` utilise la projection `BOOK_VIEW`.

**❌ Erreurs**

| Code HTTP | Code                                     | Description                          |
| --------- | ---------------------------------------- | ------------------------------------ |
| 400       | `VALIDATION_ERROR`                       | Identifiant qui n'est pas un UUID v4 |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides           |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                    |
| 404       | `BOOK_NOT_FOUND`                         | Aucun livre pour cet identifiant     |

---

## 1.3 Créer un livre

**POST** `/api/v1/books`

Crée un livre dans le catalogue et renvoie sa projection complète.

### Requête

```json
{
  "title": "Clean Code",
  "author": "Robert C. Martin",
  "isbn": "978-0-13-235088-4",
  "copiesTotal": 3
}
```

| Champ         | Type    | Requis | Validation                                                      |
| ------------- | ------- | ------ | --------------------------------------------------------------- |
| `title`       | string  | ✅     | nettoyé (`trim`), 1 à 200 caractères                            |
| `author`      | string  | ✅     | nettoyé (`trim`), 1 à 150 caractères                            |
| `isbn`        | string  | ✅     | normalisé puis ISBN-10 (`^\d{9}[\dX]$`) ou ISBN-13 (`^\d{13}$`) |
| `copiesTotal` | integer | non    | entier de 1 à 1000, défaut `1`                                  |

- La normalisation ISBN applique `trim`, supprime tous les espaces et tirets, puis passe
  la valeur en majuscules (`978-0-13-235088-4` → `9780132350884`, `0-8044-2957-x` →
  `080442957X`). La validation de forme ne vérifie pas la clé de contrôle ISBN.
- `copiesAvailable` n'est pas accepté dans le corps : il est toujours initialisé à
  `copiesTotal`.

### Réponse

**✅ 201 Created**

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Livre créé avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "title": "Clean Code",
    "author": "Robert C. Martin",
    "isbn": "9780132350884",
    "copiesTotal": 3,
    "copiesAvailable": 3,
    "createdAt": "2026-12-23T10:00:00.000Z",
    "updatedAt": "2026-12-23T10:00:00.000Z"
  }
}
```

**❌ Erreurs**

| Code HTTP | Code                                     | Description                                              |
| --------- | ---------------------------------------- | -------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`                       | Corps invalide, champ inconnu ou ISBN mal formé          |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides                               |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                                        |
| 409       | `BOOK_ISBN_ALREADY_EXISTS`               | Un livre avec cet ISBN existe déjà (après normalisation) |

### Règles

1. L'ISBN est normalisé et validé par Joi.
2. Un livre existant avec le même ISBN est recherché ; s'il existe →
   `BOOK_ISBN_ALREADY_EXISTS` (`409`).
3. `copiesAvailable = copiesTotal` et la cohérence des exemplaires est vérifiée
   (`0 <= copiesAvailable <= copiesTotal`).
4. Le payload Prisma est assemblé par `buildBookCreatePayload`, puis créé via le
   repository.

---

## 1.4 Mettre à jour un livre

**PATCH** `/api/v1/books/:id`

Applique une mise à jour partielle d'un livre existant.

### Requête

| Param | Type   | Requis | Validation |
| ----- | ------ | ------ | ---------- |
| `id`  | string | ✅     | UUID v4    |

Corps partiel : au moins un champ parmi `title`, `author`, `isbn`, `copiesTotal`, avec
les mêmes règles de validation qu'à la création. Un champ inconnu ou un corps vide est
refusé avec `400 VALIDATION_ERROR`.

```json
{
  "title": "Clean Architecture",
  "copiesTotal": 4
}
```

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Livre mis à jour avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "title": "Clean Architecture",
    "author": "Robert C. Martin",
    "isbn": "9780132350884",
    "copiesTotal": 4,
    "copiesAvailable": 3,
    "createdAt": "2026-12-23T10:00:00.000Z",
    "updatedAt": "2026-12-23T11:00:00.000Z"
  }
}
```

**❌ Erreurs**

| Code HTTP | Code                                     | Description                                                       |
| --------- | ---------------------------------------- | ----------------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`                       | Identifiant invalide, corps vide, champ invalide ou champ inconnu |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides                                        |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                                                 |
| 404       | `BOOK_NOT_FOUND`                         | Livre inconnu                                                     |
| 409       | `BOOK_ISBN_ALREADY_EXISTS`               | ISBN déjà utilisé par un autre livre                              |
| 409       | `BOOK_COPIES_BELOW_LOANED`               | `copiesTotal` inférieur au nombre d'exemplaires prêtés            |

### Règles

1. Le livre courant est chargé ; absent → `BOOK_NOT_FOUND` (`404`).
2. Si `isbn` est fourni, la disponibilité de l'ISBN est contrôlée en excluant le livre
   courant (conserver le même ISBN est accepté, y compris sous une autre écriture).
3. Si `copiesTotal` est fourni :
   - `empruntés = copiesTotal - copiesAvailable` du livre courant ;
   - `nouveauDisponible = nouveauCopiesTotal - empruntés` ;
   - si `nouveauCopiesTotal < empruntés` ou que les disponibilités sortent de
     `[0, copiesTotal]` → `BOOK_COPIES_BELOW_LOANED` (`409`).
4. Les champs omis ne sont pas modifiés ; le payload est assemblé par
   `buildBookUpdatePayload` puis appliqué via le repository.

---

## 1.5 Supprimer un livre

**DELETE** `/api/v1/books/:id`

Supprime un livre qui n'est référencé par aucun prêt.

### Requête

| Param | Type   | Requis | Validation |
| ----- | ------ | ------ | ---------- |
| `id`  | string | ✅     | UUID v4    |

### Réponse

**✅ 204 No Content** (sans corps)

**❌ Erreurs**

| Code HTTP | Code                                     | Description                                             |
| --------- | ---------------------------------------- | ------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`                       | Identifiant qui n'est pas un UUID v4                    |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides                              |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                                       |
| 404       | `BOOK_NOT_FOUND`                         | Livre inconnu                                           |
| 409       | `BOOK_HAS_LOANS`                         | Au moins un prêt actif ou historique référence le livre |

### Règles

1. Le livre est chargé ; absent → `BOOK_NOT_FOUND` (`404`).
2. Le nombre de prêts référençant le livre est compté, quel que soit leur statut
   (`ACTIVE` ou `RETURNED`). S'il est supérieur à zéro → `BOOK_HAS_LOANS` (`409`).
3. Sinon le livre est supprimé et la réponse est `204`.

---

## 1.6 Traitement interne

```text
route → authenticate → verifyUserExists → verifySession → authorize
      → validator → controller → service → helper → rules/repositories → Prisma
```

1. **route** déclare le chemin, la chaîne d'authentification, le contrôle de rôle, les
   validateurs Joi (`query`, `params` puis `body`) et le contrôleur.
2. **validator** valide et normalise les entrées (`title`, `author`, ISBN, pagination,
   UUID) avant le contrôleur.
3. **controller** lit `req.query`, `req.params.id` ou `req.body`, appelle le service et
   écrit l'enveloppe HTTP (`200`, `201` ou `204`).
4. **service** orchestre linéairement les appels, sans condition ni accès Prisma.
5. **helper** construit les filtres de liste, prépare les payloads de création/mise à
   jour, vérifie l'existence et les prêts ; **rules** portent les vérifications pures
   (`ensureBookExists`, `ensureIsbnAvailable`, `ensureCopiesConsistent`,
   `ensureBookNotLoaned`).
6. **builder** assemble les payloads Prisma ; **repository** est la seule couche à
   importer `lib/prisma`.
7. **views** définissent `BOOK_VIEW` (projection complète) et `BOOK_SUMMARY_VIEW`
   (`id`, `title`, `author`, `isbn`, réutilisée par le domaine des prêts).

---

## 🔗 Liens Utiles

- [Index du domaine](./README.md)
- [Guide du domaine](./GUIDE.md)
- [Annexes du domaine](./99-annexes.md)
- [Référence des erreurs](../../errors/reference-erreurs.md)
- [Index global](../../README.md)

---

**Dernière mise à jour** : 23 décembre 2026
