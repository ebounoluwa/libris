# 🚀 Guide — Members

[← Index du domaine](./README.md) | [Référence API →](./01-membres.md)

---

## Prérequis

- Node.js >= 22
- Une base PostgreSQL accessible (`DATABASE_URL`)
- Un compte `ADMIN` ou `LIBRARIAN` avec une adresse email vérifiée
- Un access token obtenu via `POST /api/v1/auth/login` (session persistée active)

---

## Démarrage

```bash
cp .env.example .env
npm install
npm run db:migrate
npm run dev               # http://localhost:3000
```

Toutes les routes Members attendent l'en-tête
`Authorization: Bearer <accessToken>` et vérifient la session persistée. Un rôle autre
que `ADMIN` ou `LIBRARIAN` est refusé avec `403 FORBIDDEN`.

---

## Se connecter et récupérer un access token

```bash
ACCESS_TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Motdepasse-solide1!"}' \
  | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).data.accessToken")
```

---

## Lister les membres

```bash
curl "http://localhost:3000/api/v1/members?page=1&limit=20&search=grace&status=ACTIVE" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Réponse attendue (`200`)** : `data.items` (projection `MEMBER_VIEW`) et `data.meta`
(`page`, `limit`, `total`, `totalPages`). Les membres sont triés par `name` croissant.
`search` porte sans tenir compte de la casse sur `name` et `email` ; `status` filtre sur
`ACTIVE` ou `SUSPENDED`.

---

## Détail d'un membre

```bash
curl http://localhost:3000/api/v1/members/0f8fad5b-d9cb-469f-a165-70867728950e \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Réponse attendue (`200`)** : le membre complet dans `data`. Identifiant inconnu →
`404 MEMBER_NOT_FOUND` ; UUID invalide → `400 VALIDATION_ERROR`.

---

## Créer un membre

```bash
curl -X POST http://localhost:3000/api/v1/members \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Grace Hopper",
    "email": "grace@example.com",
    "phone": "+33123456789"
  }'
```

**Réponse attendue (`201`)** : le membre créé dans `data`, avec `status: "ACTIVE"` et
l'email normalisé (`trim` + minuscule). `phone` est optionnel (`null` s'il est absent).
Un email déjà présent, y compris avec une casse ou des espaces différents, renvoie
`409 MEMBER_EMAIL_ALREADY_EXISTS`.

---

## Mettre à jour un membre

```bash
curl -X PATCH http://localhost:3000/api/v1/members/0f8fad5b-d9cb-469f-a165-70867728950e \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Alan Turing","phone":null}'
```

**Réponse attendue (`200`)** : le membre mis à jour dans `data`. Le corps est partiel
mais doit contenir au moins un champ parmi `name`, `email`, `phone`. `phone: null` efface
le téléphone. Conserver son propre email est accepté ; utiliser l'email d'un autre
membre renvoie `409 MEMBER_EMAIL_ALREADY_EXISTS`.

---

## Changer le statut d'un membre

```bash
curl -X PATCH http://localhost:3000/api/v1/members/0f8fad5b-d9cb-469f-a165-70867728950e/status \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status":"SUSPENDED"}'
```

**Réponse attendue (`200`)** : le membre avec le nouveau statut (`SUSPENDED` ou
`ACTIVE`). Un statut différent de `ACTIVE` ou `SUSPENDED` renvoie `400 VALIDATION_ERROR`.

---

## Supprimer un membre

```bash
curl -i -X DELETE http://localhost:3000/api/v1/members/0f8fad5b-d9cb-469f-a165-70867728950e \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Réponse attendue (`204`)** sans corps. Si un prêt actif ou historique référence le
membre, la suppression est refusée avec `409 MEMBER_HAS_LOANS`. Un membre inconnu renvoie
`404 MEMBER_NOT_FOUND`.

---

## Cas d'erreur

| Situation                                       | Réponse                           |
| ----------------------------------------------- | --------------------------------- |
| Jeton ou session absents/invalides/expirés      | `401 TOKEN_INVALID_OR_EXPIRED`    |
| Session absente, expirée ou révoquée            | `401 SESSION_*`                   |
| Rôle non autorisé                               | `403 FORBIDDEN`                   |
| Corps, query ou identifiant invalide            | `400 VALIDATION_ERROR`            |
| Membre inconnu                                  | `404 MEMBER_NOT_FOUND`            |
| Email déjà utilisé par un autre membre          | `409 MEMBER_EMAIL_ALREADY_EXISTS` |
| Suppression d'un membre référencé par des prêts | `409 MEMBER_HAS_LOANS`            |

Détail : [annexes du domaine](./99-annexes.md) et
[référence des erreurs](../../errors/reference-erreurs.md).

---

## Tests

```bash
npm run test:unit -- --runTestsByPath \
  tests/unit/validators/member.validator.test.js \
  tests/unit/builders/member.builder.test.js \
  tests/unit/rules/member.rules.test.js \
  tests/unit/helpers/member.helper.test.js \
  tests/unit/errors/member.errors.test.js \
  tests/unit/views/member.view.test.js \
  tests/unit/services/member.service.test.js \
  tests/unit/controllers/member.controller.test.js

npm run test:integration -- --runTestsByPath \
  tests/integration/repositories/member.repository.test.js \
  tests/integration/member.routes.test.js
```

---

## 🔗 Liens Utiles

- [Index du domaine](./README.md)
- [Référence API](./01-membres.md)
- [Index global](../../README.md)

---

**Dernière mise à jour** : 23 décembre 2026
