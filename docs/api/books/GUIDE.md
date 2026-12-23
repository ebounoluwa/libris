# 🚀 Guide — Books

[← Index du domaine](./README.md) | [Référence API →](./01-catalogue.md)

---

## Prérequis

- Node.js >= 22
- Une base PostgreSQL accessible (`DATABASE_URL`)
- Un compte `ADMIN` ou `LIBRARIAN` avec adresse email vérifiée
- Un access token obtenu via `POST /api/v1/auth/login` (session persistée active)

---

## Démarrage

```bash
cp .env.example .env
npm install
npm run db:migrate
npm run dev               # http://localhost:3000
```

Toutes les routes Books attendent l'en-tête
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

## Lister les livres

```bash
curl "http://localhost:3000/api/v1/books?page=1&limit=20&search=clean&available=true" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Réponse attendue (`200`)** : `data.items` (projection `BOOK_VIEW`) et `data.meta`
(`page`, `limit`, `total`, `totalPages`). Les livres sont triés par `title` croissant.
`search` porte sans tenir compte de la casse sur `title`, `author` et `isbn` ;
`available=true` restreint aux livres avec `copiesAvailable > 0`.

---

## Détail d'un livre

```bash
curl http://localhost:3000/api/v1/books/0f8fad5b-d9cb-469f-a165-70867728950e \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Réponse attendue (`200`)** : le livre complet dans `data`. Identifiant inconnu →
`404 BOOK_NOT_FOUND` ; UUID invalide → `400 VALIDATION_ERROR`.

---

## Créer un livre

```bash
curl -X POST http://localhost:3000/api/v1/books \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Clean Code",
    "author": "Robert C. Martin",
    "isbn": "978-0-13-235088-4",
    "copiesTotal": 3
  }'
```

**Réponse attendue (`201`)** : le livre créé dans `data`, avec `copiesAvailable = copiesTotal`
(`3`) et l'ISBN normalisé stocké (`9780132350884`). Sans `copiesTotal`, le défaut est `1`.
Un ISBN déjà présent (y compris sous une autre écriture) renvoie
`409 BOOK_ISBN_ALREADY_EXISTS`.

---

## Mettre à jour un livre

```bash
curl -X PATCH http://localhost:3000/api/v1/books/0f8fad5b-d9cb-469f-a165-70867728950e \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"title":"Clean Architecture","copiesTotal":4}'
```

**Réponse attendue (`200`)** : le livre mis à jour dans `data`. Le corps est partiel mais
doit contenir au moins un champ parmi `title`, `author`, `isbn`, `copiesTotal`.
Modifier `copiesTotal` conserve les exemplaires prêtés et recalcule `copiesAvailable` ;
une valeur inférieure aux prêts en cours renvoie `409 BOOK_COPIES_BELOW_LOANED`.

---

## Supprimer un livre

```bash
curl -i -X DELETE http://localhost:3000/api/v1/books/0f8fad5b-d9cb-469f-a165-70867728950e \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Réponse attendue (`204`)** sans corps. Si un prêt actif ou historique référence le
livre, la suppression est refusée avec `409 BOOK_HAS_LOANS`. Un livre inconnu renvoie
`404 BOOK_NOT_FOUND`.

---

## Cas d'erreur

| Situation                                      | Réponse                        |
| ---------------------------------------------- | ------------------------------ |
| Jeton ou session absents/invalides/expirés     | `401 TOKEN_INVALID_OR_EXPIRED` |
| Session absente, expirée ou révoquée           | `401 SESSION_*`                |
| Rôle non autorisé                              | `403 FORBIDDEN`                |
| Corps, query ou identifiant invalide           | `400 VALIDATION_ERROR`         |
| Livre inconnu                                  | `404 BOOK_NOT_FOUND`           |
| ISBN déjà utilisé                              | `409 BOOK_ISBN_ALREADY_EXISTS` |
| `copiesTotal` inférieur aux exemplaires prêtés | `409 BOOK_COPIES_BELOW_LOANED` |
| Suppression d'un livre référencé par des prêts | `409 BOOK_HAS_LOANS`           |

Détail : [annexes du domaine](./99-annexes.md) et
[référence des erreurs](../../errors/reference-erreurs.md).

---

## Tests

```bash
npm run test:unit -- --runTestsByPath \
  tests/unit/validators/book.validator.test.js \
  tests/unit/builders/book.builder.test.js \
  tests/unit/rules/book.rules.test.js \
  tests/unit/helpers/book.helper.test.js \
  tests/unit/helpers/pagination.helper.test.js \
  tests/unit/services/book.service.test.js \
  tests/unit/controllers/book.controller.test.js

npm run test:integration -- --runTestsByPath \
  tests/integration/repositories/book.repository.test.js \
  tests/integration/book.routes.test.js
```

---

## 🔗 Liens Utiles

- [Index du domaine](./README.md)
- [Référence API](./01-catalogue.md)
- [Index global](../../README.md)

---

**Dernière mise à jour** : 23 décembre 2026
