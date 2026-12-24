# 🚀 Guide — Loans

[← Index du domaine](./README.md) | [Référence API →](./01-prets.md)

---

## Prérequis

- Node.js >= 22
- Une base PostgreSQL accessible (`DATABASE_URL`)
- Un compte `ADMIN` ou `LIBRARIAN` avec une adresse email vérifiée
- Un access token obtenu via `POST /api/v1/auth/login` (session persistée active)
- Un livre disposant d'au moins un exemplaire disponible et un membre `ACTIVE`

---

## Démarrage

```bash
cp .env.example .env
npm install
npm run db:migrate
npm run dev               # http://localhost:3000
```

Toutes les routes Loans attendent l'en-tête
`Authorization: Bearer <accessToken>` et vérifient la session persistée. Un rôle autre
que `ADMIN` ou `LIBRARIAN` est refusé avec `403 FORBIDDEN`.

Configuration des prêts (variables d'environnement validées par Joi) :

| Variable                     | Défaut | Rôle                                                                |
| ---------------------------- | ------ | ------------------------------------------------------------------- |
| `LOAN_DURATION_DAYS`         | `14`   | Durée d'un prêt en jours (entier 1–90).                             |
| `LOAN_MAX_ACTIVE_PER_MEMBER` | `3`    | Nombre maximal de prêts actifs simultanés par membre (entier 1–20). |
| `FINE_PER_DAY`               | `0.50` | Montant de l'amende par jour de retard (nombre ≥ 0, 2 décimales).   |

---

## Se connecter et récupérer un access token

```bash
ACCESS_TOKEN=$(curl -s -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"Motdepasse-solide1!"}' \
  | node -pe "JSON.parse(require('fs').readFileSync(0,'utf8')).data.accessToken")
```

---

## Emprunter un livre

```bash
curl -X POST http://localhost:3000/api/v1/loans \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "bookId": "0f8fad5b-d9cb-469f-a165-70867728950e",
    "memberId": "1b6f5e3c-8a0d-4c2e-9f7b-123456789abc"
  }'
```

**Réponse attendue (`201`)** : le prêt créé dans `data` avec `status: "ACTIVE"`,
`returnedAt: null`, `fineAmount: "0.00"`, `dueAt = borrowedAt + LOAN_DURATION_DAYS`, le
livre et le membre en résumé, et le stock du livre décrémenté d'un exemplaire.

Refus possibles : membre inconnu (`404 MEMBER_NOT_FOUND`), membre suspendu
(`409 MEMBER_SUSPENDED`), livre inconnu (`404 BOOK_NOT_FOUND`), doublon actif ou en
retard (`409 LOAN_ALREADY_ACTIVE`), quota atteint (`409 LOAN_QUOTA_EXCEEDED`), stock
épuisé (`409 BOOK_UNAVAILABLE`).

---

## Enregistrer un retour

```bash
curl -X POST http://localhost:3000/api/v1/loans/5c9d7f0a-2b1e-4f3a-8c6d-0123456789ab/return \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Réponse attendue (`200`)** : le prêt dans `data` avec `status: "RETURNED"`, `returnedAt`
renseigné et `fineAmount` calculé. Sans retard, l'amende vaut `"0.00"` ; sinon chaque jour
de retard entamé est facturé `FINE_PER_DAY` (arrondi à 2 décimales). Le stock est
réincrémenté sans dépasser `copiesTotal`. Un retour sur un prêt déjà rendu renvoie
`409 LOAN_ALREADY_RETURNED` ; un prêt inconnu `404 LOAN_NOT_FOUND`.

---

## Lister les prêts

```bash
curl "http://localhost:3000/api/v1/loans?page=1&limit=20&status=ACTIVE&memberId=1b6f5e3c-8a0d-4c2e-9f7b-123456789abc&bookId=0f8fad5b-d9cb-469f-a165-70867728950e" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Réponse attendue (`200`)** : `data.items` (projection `LOAN_VIEW`, `fineAmount` formaté)
et `data.meta` (`page`, `limit`, `total`, `totalPages`). Les prêts sont triés par
`borrowedAt` décroissant. `status` accepte `ACTIVE`, `RETURNED` ou `OVERDUE` ;
`memberId` et `bookId` attendent des UUID v4.

---

## Détail d'un prêt

```bash
curl http://localhost:3000/api/v1/loans/5c9d7f0a-2b1e-4f3a-8c6d-0123456789ab \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Réponse attendue (`200`)** : le prêt complet dans `data`. Identifiant inconnu →
`404 LOAN_NOT_FOUND` ; UUID invalide → `400 VALIDATION_ERROR`.

---

## Historique des prêts d'un membre

```bash
curl "http://localhost:3000/api/v1/members/1b6f5e3c-8a0d-4c2e-9f7b-123456789abc/loans?page=1&limit=20&status=RETURNED" \
  -H "Authorization: Bearer $ACCESS_TOKEN"
```

**Réponse attendue (`200`)** : `data.items` et `data.meta`, filtrés sur le membre indiqué
et triés par `borrowedAt` décroissant. La query n'accepte que `page`, `limit` et `status` ;
`memberId` et `bookId` y sont refusés (`400 VALIDATION_ERROR`). Un membre inconnu renvoie
`404 MEMBER_NOT_FOUND`.

---

## Basculer les prêts échus en `OVERDUE`

```bash
npm run loans:mark-overdue
```

**Sortie attendue** : `Prêts passés en OVERDUE : <nombre>`. Le script bascule uniquement
les prêts `ACTIVE` dont `dueAt` est antérieur à l'instant courant et se déconnecte de
Prisma à la fin. Il est destiné à être planifié (cron quotidien) ; le statut `OVERDUE`
reste retournable et continue de compter dans le quota et la détection des doublons.

---

## Cas d'erreur

| Situation                                           | Réponse                        |
| --------------------------------------------------- | ------------------------------ |
| Jeton ou session absents/invalides/expirés          | `401 TOKEN_INVALID_OR_EXPIRED` |
| Session absente, expirée ou révoquée                | `401 SESSION_*`                |
| Rôle non autorisé                                   | `403 FORBIDDEN`                |
| Corps, query ou identifiant invalide                | `400 VALIDATION_ERROR`         |
| Membre inconnu                                      | `404 MEMBER_NOT_FOUND`         |
| Livre inconnu                                       | `404 BOOK_NOT_FOUND`           |
| Prêt inconnu                                        | `404 LOAN_NOT_FOUND`           |
| Membre suspendu                                     | `409 MEMBER_SUSPENDED`         |
| Prêt déjà rendu                                     | `409 LOAN_ALREADY_RETURNED`    |
| Prêt actif ou en retard déjà existant pour ce livre | `409 LOAN_ALREADY_ACTIVE`      |
| Quota de prêts actifs atteint                       | `409 LOAN_QUOTA_EXCEEDED`      |
| Aucun exemplaire disponible                         | `409 BOOK_UNAVAILABLE`         |

Détail : [annexes du domaine](./99-annexes.md) et
[référence des erreurs](../../errors/reference-erreurs.md).

---

## Tests

```bash
npm run test:unit -- --runTestsByPath \
  tests/unit/config/env.test.js \
  tests/unit/utils/date.util.test.js \
  tests/unit/utils/money.util.test.js \
  tests/unit/validators/loan.validator.test.js \
  tests/unit/builders/loan.builder.test.js \
  tests/unit/rules/loan.rules.test.js \
  tests/unit/helpers/loan.helper.test.js \
  tests/unit/errors/loan.errors.test.js \
  tests/unit/views/loan.view.test.js \
  tests/unit/services/loan.service.test.js \
  tests/unit/controllers/loan.controller.test.js

npm run test:integration -- --runTestsByPath \
  tests/integration/repositories/loan.repository.test.js \
  tests/integration/loan.routes.test.js \
  tests/integration/markOverdueLoans.script.test.js
```

---

## 🔗 Liens Utiles

- [Index du domaine](./README.md)
- [Référence API](./01-prets.md)
- [Index global](../../README.md)

---

**Dernière mise à jour** : 24 décembre 2026
