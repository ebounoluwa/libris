# 👥 Membres

[← Retour à l'index du domaine](./README.md) | [Annexes →](./99-annexes.md)

---

## Vue d'ensemble

Le domaine Members expose la gestion des membres emprunteurs pour le personnel de la
bibliothèque. Toutes les routes sont protégées par la chaîne
`authenticate` → `verifyUserExists` → `verifySession` → `authorize("ADMIN", "LIBRARIAN")` :
un access token valide lié à un utilisateur et une session persistée active sont requis,
et seuls les rôles `ADMIN` et `LIBRARIAN` sont autorisés.

| Endpoint                           | Accès                | Rôle                                      |
| ---------------------------------- | -------------------- | ----------------------------------------- |
| `GET /api/v1/members`              | `ADMIN`, `LIBRARIAN` | Lister, rechercher et paginer les membres |
| `GET /api/v1/members/:id`          | `ADMIN`, `LIBRARIAN` | Consulter le détail d'un membre           |
| `POST /api/v1/members`             | `ADMIN`, `LIBRARIAN` | Créer un membre                           |
| `PATCH /api/v1/members/:id`        | `ADMIN`, `LIBRARIAN` | Mettre à jour partiellement un membre     |
| `PATCH /api/v1/members/:id/status` | `ADMIN`, `LIBRARIAN` | Suspendre ou réactiver un membre          |
| `DELETE /api/v1/members/:id`       | `ADMIN`, `LIBRARIAN` | Supprimer un membre sans prêt associé     |

Toutes les réponses suivent l'enveloppe commune décrite dans les
[conventions](../../api/conventions.md). Les erreurs d'authentification et
d'autorisation sont décrites dans la [référence des erreurs](../../errors/reference-erreurs.md).

> La route `GET /api/v1/members/:id/loans` (historique des prêts d'un membre) appartient
> au domaine Loans : voir [la documentation des prêts](../loans/01-prets.md#15-historique-des-prêts-dun-membre).

---

## 1.1 Lister les membres

**GET** `/api/v1/members`

Renvoie une page de membres triée par `name` croissant.

### Requête

| Param    | Type    | Requis | Défaut | Validation / comportement                             |
| -------- | ------- | ------ | ------ | ----------------------------------------------------- |
| `page`   | integer | non    | `1`    | Entier ≥ 1                                            |
| `limit`  | integer | non    | `20`   | Entier entre 1 et 100                                 |
| `search` | string  | non    | —      | Recherche insensible à la casse sur `name` et `email` |
| `status` | string  | non    | —      | Filtre `ACTIVE` ou `SUSPENDED`                        |

- Les chaînes de query sont converties par Joi (`"1"` → `1`).
- `search` est nettoyé (`trim`) ; une valeur vide n'applique aucun filtre.
- Un paramètre inconnu ou invalide est refusé avec `400 VALIDATION_ERROR`.

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Liste des membres récupérée avec succès.",
  "data": {
    "items": [
      {
        "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
        "name": "Grace Hopper",
        "email": "grace@example.com",
        "phone": "+33123456789",
        "status": "ACTIVE",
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

| Champ               | Type         | Description                                       |
| ------------------- | ------------ | ------------------------------------------------- |
| `items`             | array        | Page courante de membres (`MEMBER_VIEW`)          |
| `items[].id`        | string       | UUID du membre                                    |
| `items[].name`      | string       | Nom complet                                       |
| `items[].email`     | string       | Email normalisé et unique                         |
| `items[].phone`     | string\|null | Téléphone optionnel                               |
| `items[].status`    | string       | `ACTIVE` ou `SUSPENDED`                           |
| `items[].createdAt` | string       | Date de création (ISO 8601)                       |
| `items[].updatedAt` | string       | Date de mise à jour (ISO 8601)                    |
| `meta.page`         | integer      | Page demandée                                     |
| `meta.limit`        | integer      | Taille de page                                    |
| `meta.total`        | integer      | Nombre total de membres correspondant aux filtres |
| `meta.totalPages`   | integer      | `ceil(total / limit)`, `0` si la liste est vide   |

**❌ Erreurs**

| Code HTTP | Code                         | Description                                                   |
| --------- | ---------------------------- | ------------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`           | Query invalide (`page`, `limit`, `status`, paramètre inconnu) |
| 401       | `TOKEN_INVALID_OR_EXPIRED`   | Access token absent, invalide, expiré ou incomplet            |
| 401       | `SESSION_*` / `UNAUTHORIZED` | Session absente, expirée, révoquée ou utilisateur introuvable |
| 403       | `FORBIDDEN`                  | Rôle non autorisé                                             |

### Règles

1. Si `search` est fourni, un filtre `OR` est construit sur `name` et `email` avec
   `contains` et `mode: "insensitive"`.
2. Si `status` est fourni, le filtre `status` est ajouté (`ACTIVE` ou `SUSPENDED`).
3. Le tri est `name` croissant ; `skip = (page - 1) * limit` et `take = limit`.
4. `findMembers` et `countMembers` reçoivent le même `where` pour que `meta.total` reste
   cohérent avec la page.

---

## 1.2 Détail d'un membre

**GET** `/api/v1/members/:id`

Renvoie la projection complète d'un membre.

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
  "message": "Membre récupéré avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "name": "Grace Hopper",
    "email": "grace@example.com",
    "phone": "+33123456789",
    "status": "ACTIVE",
    "createdAt": "2026-12-23T10:00:00.000Z",
    "updatedAt": "2026-12-23T10:00:00.000Z"
  }
}
```

`data` utilise la projection `MEMBER_VIEW`.

**❌ Erreurs**

| Code HTTP | Code                                     | Description                          |
| --------- | ---------------------------------------- | ------------------------------------ |
| 400       | `VALIDATION_ERROR`                       | Identifiant qui n'est pas un UUID v4 |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides           |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                    |
| 404       | `MEMBER_NOT_FOUND`                       | Aucun membre pour cet identifiant    |

---

## 1.3 Créer un membre

**POST** `/api/v1/members`

Crée un membre et renvoie sa projection complète.

### Requête

```json
{
  "name": "Grace Hopper",
  "email": "grace@example.com",
  "phone": "+33123456789"
}
```

| Champ   | Type   | Requis | Validation                                                                              |
| ------- | ------ | ------ | --------------------------------------------------------------------------------------- |
| `name`  | string | ✅     | nettoyé (`trim`), 2 à 100 caractères                                                    |
| `email` | string | ✅     | nettoyé (`trim`), passé en minuscules, email valide                                     |
| `phone` | string | non    | nettoyé (`trim`), 6 à 20 caractères parmi chiffres, `+`, espaces, tirets et parenthèses |

- `email` est normalisé (`trim` + minuscule) avant la recherche d'unicité, la validation
  et le stockage.
- `status` n'est pas accepté dans le corps : le membre est toujours créé `ACTIVE`.
- `phone` est optionnel ; s'il est absent, la valeur stockée est `null`.

### Réponse

**✅ 201 Created**

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Membre créé avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "name": "Grace Hopper",
    "email": "grace@example.com",
    "phone": "+33123456789",
    "status": "ACTIVE",
    "createdAt": "2026-12-23T10:00:00.000Z",
    "updatedAt": "2026-12-23T10:00:00.000Z"
  }
}
```

**❌ Erreurs**

| Code HTTP | Code                                     | Description                                                |
| --------- | ---------------------------------------- | ---------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`                       | Corps invalide ou champ inconnu                            |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides                                 |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                                          |
| 409       | `MEMBER_EMAIL_ALREADY_EXISTS`            | Un membre avec cet email existe déjà (après normalisation) |

### Règles

1. L'email est normalisé et validé par Joi.
2. Un membre existant avec le même email est recherché ; s'il existe →
   `MEMBER_EMAIL_ALREADY_EXISTS` (`409`).
3. Le payload Prisma est assemblé par `buildMemberCreatePayload` avec `status: "ACTIVE"`.
4. Le membre est créé via le repository avec la projection `MEMBER_VIEW`.

---

## 1.4 Mettre à jour un membre

**PATCH** `/api/v1/members/:id`

Applique une mise à jour partielle d'un membre existant.

### Requête

| Param | Type   | Requis | Validation |
| ----- | ------ | ------ | ---------- |
| `id`  | string | ✅     | UUID v4    |

Corps partiel : au moins un champ parmi `name`, `email`, `phone`, avec les mêmes règles de
validation qu'à la création. `phone: null` efface le téléphone. Un champ inconnu ou un
corps vide est refusé avec `400 VALIDATION_ERROR`.

```json
{
  "name": "Alan Turing",
  "phone": null
}
```

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Membre mis à jour avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "name": "Alan Turing",
    "email": "grace@example.com",
    "phone": null,
    "status": "ACTIVE",
    "createdAt": "2026-12-23T10:00:00.000Z",
    "updatedAt": "2026-12-23T11:00:00.000Z"
  }
}
```

**❌ Erreurs**

| Code HTTP | Code                                     | Description                                                 |
| --------- | ---------------------------------------- | ----------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`                       | Identifiant invalide, corps vide, champ invalide ou inconnu |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides                                  |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                                           |
| 404       | `MEMBER_NOT_FOUND`                       | Membre inconnu                                              |
| 409       | `MEMBER_EMAIL_ALREADY_EXISTS`            | Email déjà utilisé par un autre membre                      |

### Règles

1. Le membre courant est chargé ; absent → `MEMBER_NOT_FOUND` (`404`).
2. Si `email` est fourni, la disponibilité de l'email est contrôlée en excluant le membre
   courant (conserver le même email est accepté, y compris sous une autre casse).
3. Les champs omis ne sont pas modifiés ; `phone: null` efface explicitement le téléphone.
4. Le payload est assemblé par `buildMemberUpdatePayload` puis appliqué via le repository.

---

## 1.5 Changer le statut d'un membre

**PATCH** `/api/v1/members/:id/status`

Suspend ou réactive un membre existant.

### Requête

| Param | Type   | Requis | Validation |
| ----- | ------ | ------ | ---------- |
| `id`  | string | ✅     | UUID v4    |

```json
{
  "status": "SUSPENDED"
}
```

| Champ    | Type   | Requis | Validation                         |
| -------- | ------ | ------ | ---------------------------------- |
| `status` | string | ✅     | `ACTIVE` ou `SUSPENDED` uniquement |

### Réponse

**✅ 200 OK**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Statut du membre mis à jour avec succès.",
  "data": {
    "id": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "name": "Grace Hopper",
    "email": "grace@example.com",
    "phone": "+33123456789",
    "status": "SUSPENDED",
    "createdAt": "2026-12-23T10:00:00.000Z",
    "updatedAt": "2026-12-23T11:00:00.000Z"
  }
}
```

**❌ Erreurs**

| Code HTTP | Code                                     | Description                                 |
| --------- | ---------------------------------------- | ------------------------------------------- |
| 400       | `VALIDATION_ERROR`                       | Identifiant invalide ou statut non autorisé |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides                  |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                           |
| 404       | `MEMBER_NOT_FOUND`                       | Membre inconnu                              |

### Règles

1. Le membre courant est chargé ; absent → `MEMBER_NOT_FOUND` (`404`).
2. Seul le champ `status` est modifié, avec la valeur `ACTIVE` ou `SUSPENDED`.
3. Le membre mis à jour est renvoyé avec la projection `MEMBER_VIEW`.

---

## 1.6 Supprimer un membre

**DELETE** `/api/v1/members/:id`

Supprime un membre qui n'est référencé par aucun prêt.

### Requête

| Param | Type   | Requis | Validation |
| ----- | ------ | ------ | ---------- |
| `id`  | string | ✅     | UUID v4    |

### Réponse

**✅ 204 No Content** (sans corps)

**❌ Erreurs**

| Code HTTP | Code                                     | Description                                              |
| --------- | ---------------------------------------- | -------------------------------------------------------- |
| 400       | `VALIDATION_ERROR`                       | Identifiant qui n'est pas un UUID v4                     |
| 401       | `TOKEN_INVALID_OR_EXPIRED` / `SESSION_*` | Jeton ou session invalides                               |
| 403       | `FORBIDDEN`                              | Rôle non autorisé                                        |
| 404       | `MEMBER_NOT_FOUND`                       | Membre inconnu                                           |
| 409       | `MEMBER_HAS_LOANS`                       | Au moins un prêt actif ou historique référence le membre |

### Règles

1. Le membre est chargé ; absent → `MEMBER_NOT_FOUND` (`404`).
2. Le nombre de prêts référençant le membre est compté, quel que soit leur statut
   (`ACTIVE`, `RETURNED` ou `OVERDUE`). S'il est supérieur à zéro →
   `MEMBER_HAS_LOANS` (`409`).
3. Sinon le membre est supprimé et la réponse est `204`.

---

## 1.7 Traitement interne

```text
route → authenticate → verifyUserExists → verifySession → authorize
      → validator → controller → service → helper → rules/repositories → Prisma
```

1. **route** déclare le chemin, la chaîne d'authentification, le contrôle de rôle, les
   validateurs Joi (`query`, `params` puis `body`) et le contrôleur.
2. **validator** valide et normalise les entrées (`name`, `email`, `phone`, `status`,
   pagination, UUID) avant le contrôleur.
3. **controller** lit `req.query`, `req.params.id` ou `req.body`, appelle le service et
   écrit l'enveloppe HTTP (`200`, `201` ou `204`).
4. **service** orchestre linéairement les appels, sans condition ni accès Prisma.
5. **helper** construit les filtres de liste, prépare les payloads de création/mise à
   jour et de changement de statut, vérifie l'existence et les prêts ; **rules** portent
   les vérifications pures (`ensureMemberExists`, `ensureMemberEmailAvailable`,
   `ensureMemberNotLoaned`).
6. **builder** assemble les payloads Prisma ; **repository** est la seule couche à
   importer `lib/prisma`.
7. **views** définissent `MEMBER_VIEW` (projection complète) et `MEMBER_SUMMARY_VIEW`
   (`id`, `name`, `email`, réutilisée par le domaine des prêts).

---

## 🔗 Liens Utiles

- [Index du domaine](./README.md)
- [Guide du domaine](./GUIDE.md)
- [Annexes du domaine](./99-annexes.md)
- [Référence des erreurs](../../errors/reference-erreurs.md)
- [Index global](../../README.md)

---

**Dernière mise à jour** : 24 décembre 2026
