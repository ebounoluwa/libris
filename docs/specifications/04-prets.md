# 🔄 Spécification — Prêts, retours et amendes

[← Membres](./03-membres.md) | [Index des spécifications](./README.md) | [Transverse →](./05-transverse-et-qualite.md)

---

## Objectif

Implémenter le cœur métier du MVP : l'emprunt d'un livre par un membre, le retour, la
gestion des échéances, des retards et des amendes.

### Prérequis

- Étape 1 terminée : middleware `authenticate` et `authorize`.
- Étapes 2 et 3 terminées : domaines `books` et `members` opérationnels.

---

## Modèle de données

Le modèle `Loan` existant est utilisé sans changement de schéma :

| Champ        | Type      | Rôle                                                   |
| ------------ | --------- | ------------------------------------------------------ |
| `id`         | UUID      | Identifiant du prêt.                                   |
| `bookId`     | UUID      | Livre emprunté.                                        |
| `memberId`   | UUID      | Membre emprunteur.                                     |
| `status`     | enum      | `ACTIVE`, `RETURNED`, `OVERDUE`.                       |
| `borrowedAt` | datetime  | Date d'emprunt (défaut `now()`).                       |
| `dueAt`      | datetime  | Date d'échéance de retour.                             |
| `returnedAt` | datetime? | Date de retour effectif.                               |
| `fineAmount` | Decimal   | Amende calculée (2 décimales, `0.00` si aucun retard). |

---

## Configuration

| Variable                     | Défaut | Rôle                                                                |
| ---------------------------- | ------ | ------------------------------------------------------------------- |
| `LOAN_DURATION_DAYS`         | `14`   | Durée d'un prêt en jours (entier 1–90).                             |
| `LOAN_MAX_ACTIVE_PER_MEMBER` | `3`    | Nombre maximal de prêts actifs simultanés par membre (entier 1–20). |
| `FINE_PER_DAY`               | `0.50` | Montant de l'amende par jour de retard (nombre ≥ 0, 2 décimales).   |

---

## Règles métier

### Emprunt

À l'emprunt, les vérifications s'appliquent dans cet ordre :

1. Le membre existe → sinon `MEMBER_NOT_FOUND` (`404`).
2. Le membre est `ACTIVE` → sinon `MEMBER_SUSPENDED` (`409`).
3. Le livre existe → sinon `BOOK_NOT_FOUND` (`404`).
4. Le membre n'a pas déjà un prêt `ACTIVE` ou `OVERDUE` pour ce même livre → sinon
   `LOAN_ALREADY_ACTIVE` (`409`).
5. Le membre a moins de `LOAN_MAX_ACTIVE_PER_MEMBER` prêts `ACTIVE` ou `OVERDUE` → sinon
   `LOAN_QUOTA_EXCEEDED` (`409`).
6. Le livre a au moins un exemplaire disponible (`copiesAvailable > 0`) → sinon
   `BOOK_UNAVAILABLE` (`409`).

Puis, **dans une transaction** :

- Décrément conditionnel et atomique de `Book.copiesAvailable`
  (`updateMany` avec `where { id, copiesAvailable: { gt: 0 } }` ; si `count === 0` →
  `BOOK_UNAVAILABLE`).
- Création du prêt : `status = ACTIVE`, `borrowedAt = now`, `dueAt = now + LOAN_DURATION_DAYS`,
  `fineAmount = 0`.

### Retour

1. Le prêt existe → sinon `LOAN_NOT_FOUND` (`404`).
2. Le prêt n'est pas déjà `RETURNED` → sinon `LOAN_ALREADY_RETURNED` (`409`).
3. Calcul du retard : si `now > dueAt`, `joursDeRetard = ceil((now - dueAt) / 24 h)`
   (tout jour entamé est dû), sinon `0`. `fineAmount = joursDeRetard × FINE_PER_DAY`
   (arrondi 2 décimales).
4. **Dans une transaction** :
   - Mise à jour du prêt : `status = RETURNED`, `returnedAt = now`, `fineAmount`.
   - Incrément du stock : `Book.copiesAvailable + 1` (sans dépasser `copiesTotal`).

> Le calcul de l'amende se base sur `dueAt` et non sur le statut : un prêt encore marqué
> `ACTIVE` mais dont la date d'échéance est dépassée est bien compté en retard.

### Passage automatique en `OVERDUE`

Les prêts `ACTIVE` dont `dueAt < now` sont basculés en `OVERDUE` par un traitement dédié :

- Service `markOverdueLoans()` : mise à jour en masse
  (`status = OVERDUE` pour `status = ACTIVE` et `dueAt < now`), retourne le nombre de prêts
  mis à jour.
- Script `scripts/markOverdueLoans.js` exécuté par `npm run loans:mark-overdue`, destiné à
  être planifié (cron quotidien).
- Le statut `OVERDUE` sert à la visibilité et aux filtres ; il ne bloque ni le retour ni
  les règles d'emprunt (un prêt `OVERDUE` compte dans le quota et empêche un doublon).

---

## Contrat d'API

Base : `/api/v1/loans`. Toutes les routes exigent
`authenticate` + `authorize('ADMIN', 'LIBRARIAN')`. Les réponses suivent l'enveloppe commune.

Les montants (`fineAmount`) sont renvoyés en chaîne décimale à 2 décimales (ex. `"1.50"`),
conformément à la convention des montants Prisma `Decimal`.

### 1. Créer un prêt (emprunt)

**POST** `/api/v1/loans`

```json
{ "bookId": "…", "memberId": "…" }
```

| Champ      | Validation  |
| ---------- | ----------- |
| `bookId`   | UUID requis |
| `memberId` | UUID requis |

**201 Created** : `data` = prêt (`LOAN_VIEW`) avec le livre et le membre en résumé.
**Erreurs** : `VALIDATION_ERROR` (`400`), `BOOK_NOT_FOUND` (`404`), `MEMBER_NOT_FOUND`
(`404`), `MEMBER_SUSPENDED` (`409`), `LOAN_ALREADY_ACTIVE` (`409`),
`LOAN_QUOTA_EXCEEDED` (`409`), `BOOK_UNAVAILABLE` (`409`).

### 2. Enregistrer un retour

**POST** `/api/v1/loans/:id/return` (`id` UUID)

**200 OK** : `data` = prêt mis à jour (`status: 'RETURNED'`, `returnedAt`, `fineAmount`).
**Erreurs** : `VALIDATION_ERROR` (`400`), `LOAN_NOT_FOUND` (`404`),
`LOAN_ALREADY_RETURNED` (`409`).

### 3. Lister les prêts

**GET** `/api/v1/loans`

Query :

| Param      | Type      | Défaut | Description                               |
| ---------- | --------- | ------ | ----------------------------------------- |
| `page`     | int ≥ 1   | `1`    | Page demandée.                            |
| `limit`    | int 1–100 | `20`   | Taille de page.                           |
| `status`   | enum      | —      | Filtre `ACTIVE`, `RETURNED` ou `OVERDUE`. |
| `memberId` | UUID      | —      | Filtre par membre.                        |
| `bookId`   | UUID      | —      | Filtre par livre.                         |

**200 OK** : `data = { items: Loan[], meta: { page, limit, total, totalPages } }`.

Tri par défaut : `borrowedAt` décroissant.

### 4. Détail d'un prêt

**GET** `/api/v1/loans/:id`

**200 OK** : `data` = `Loan` (`LOAN_VIEW`).
**Erreurs** : `LOAN_NOT_FOUND` (`404`).

### 5. Historique des prêts d'un membre

**GET** `/api/v1/members/:id/loans`

Route déclarée dans `member.routes.js` (ou montée dans `routes/index.js`), branchée sur le
contrôleur `loans` ; mêmes filtres de pagination/statut que `GET /loans`, `memberId`
imposé par le paramètre de route.

**200 OK** : `data = { items: Loan[], meta: { page, limit, total, totalPages } }`.
**Erreurs** : `MEMBER_NOT_FOUND` (`404`), `VALIDATION_ERROR` (`400`).

---

## Codes d'erreur à ajouter (domaine `loans`)

| Code                    | HTTP  | Cas                                                   |
| ----------------------- | ----- | ----------------------------------------------------- |
| `LOAN_NOT_FOUND`        | `404` | Aucun prêt pour cet identifiant.                      |
| `LOAN_ALREADY_RETURNED` | `409` | Retour sur un prêt déjà rendu.                        |
| `LOAN_ALREADY_ACTIVE`   | `409` | Ce membre a déjà un prêt en cours pour ce livre.      |
| `LOAN_QUOTA_EXCEEDED`   | `409` | Quota maximal de prêts actifs atteint pour ce membre. |
| `BOOK_UNAVAILABLE`      | `409` | Aucun exemplaire disponible pour ce livre.            |

Codes réutilisés : `BOOK_NOT_FOUND`, `MEMBER_NOT_FOUND`, `MEMBER_SUSPENDED` (domaines
`books`/`members`), `VALIDATION_ERROR`.

---

## Découpage en couches (fichiers à créer)

| Couche       | Fichiers                                                                                                                                                                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Config       | `src/config/env.js` (`LOAN_DURATION_DAYS`, `LOAN_MAX_ACTIVE_PER_MEMBER`, `FINE_PER_DAY`)                                                                                                                                                      |
| Validators   | `src/validators/loan.validator.js` (`loanCreateSchema`, `loanListQuerySchema`, `loanIdSchema`)                                                                                                                                                |
| Routes       | `src/routes/loan.routes.js` (montage `/loans` + route `/:id/return`), route `/members/:id/loans`                                                                                                                                              |
| Controllers  | `src/controllers/loan.controller.js`                                                                                                                                                                                                          |
| Services     | `src/services/loan.service.js` (`createLoan`, `returnLoan`, `listLoans`, `getLoan`, `markOverdueLoans`)                                                                                                                                       |
| Helpers      | `src/helpers/loan.helper.js` (vérifications d'emprunt, calcul du retour et de l'amende, préparation du prêt)                                                                                                                                  |
| Rules        | `src/rules/loan.rules.js` (règles d'éligibilité du membre, d'unicité du prêt actif, de quota, de disponibilité du livre et de retour)                                                                                                         |
| Builders     | `src/builders/loan.builder.js` (`buildLoanCreatePayload`, `buildLoanReturnPayload`)                                                                                                                                                           |
| Repositories | `src/repositories/loan.repository.js` (`createLoan`, `findLoanById`, `findLoans`, `countLoans`, `countActiveLoansByMember`, `hasActiveLoanForBookAndMember`, `updateLoanReturn`, `markOverdueLoans`, requêtes transactionnelles livre + prêt) |
| Views        | `src/views/loan.view.js` (`LOAN_VIEW` avec résumés `book` et `member`)                                                                                                                                                                        |
| Utils        | `src/utils/date.util.js` (`addDays`, `diffInDaysCeil`), utilitaire monétaire décimal si besoin                                                                                                                                                |
| Erreurs      | `src/errors/codes/loan.error.codes.js`, `src/errors/domains/loan.errors.js`                                                                                                                                                                   |
| Scripts      | `scripts/markOverdueLoans.js`, scripts npm `loans:mark-overdue` dans `package.json`                                                                                                                                                           |
| Barrels      | Mise à jour des `index.js` de chaque couche concernée                                                                                                                                                                                         |

---

## Critères d'acceptation

- [ ] Un emprunt valide crée le prêt, calcule `dueAt` et décrémente `copiesAvailable` de façon atomique.
- [ ] Toutes les règles de refus (membre inconnu/suspendu, livre inconnu/indisponible, doublon, quota) renvoient le bon code d'erreur.
- [ ] À stock épuisé (`copiesAvailable = 0`), deux emprunts concurrents ne peuvent pas tous deux réussir.
- [ ] Un retour passe le prêt à `RETURNED`, renseigne `returnedAt`, ré-incrémente le stock et calcule l'amende si retard.
- [ ] Un prêt retourné deux fois est refusé (`LOAN_ALREADY_RETURNED`).
- [ ] Un prêt en retard avec `dueAt` dépassé est correctement amendé (arrondi au jour entamé) même s'il est encore `ACTIVE`.
- [ ] Le script `loans:mark-overdue` bascule les prêts échus en `OVERDUE`.
- [ ] Les listes sont paginées et filtrables (statut, membre, livre).
- [ ] L'historique d'un membre est accessible via `GET /members/:id/loans`.
- [ ] Les erreurs du domaine sont documentées dans `docs/api/loans/99-annexes.md` après implémentation.

## Tests prévus

- **Unitaires** : calcul de `dueAt`, calcul de retard et d'amende (même jour, 1 jour,
  plusieurs jours, arrondi), règles (`memberActive`, `notAlreadyActive`, `quota`,
  `bookAvailable`, `returnable`), schémas Joi, builders, helper de retour.
- **Intégration** : parcours emprunt → retour sans retard, emprunt → retour en retard avec
  amende, refus quota/doublon/indisponibilité/membre suspendu, mise à jour du stock,
  filtres et pagination, script de bascule `OVERDUE`.

---

**Dernière mise à jour** : 21 décembre 2026
