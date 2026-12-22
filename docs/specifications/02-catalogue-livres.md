# 📚 Spécification — Catalogue des livres

[← Auth](./01-authentification.md) | [Index des spécifications](./README.md) | [Membres →](./03-membres.md)

---

## Objectif

Permettre au personnel authentifié (`ADMIN`, `LIBRARIAN`) de gérer le catalogue des
livres et le nombre d'exemplaires disponibles.

### Prérequis

- Étape 1 terminée : middleware `authenticate` et `authorize` disponibles.

---

## Modèle de données

Le modèle `Book` existant est utilisé sans changement de schéma :

| Champ                    | Type     | Rôle                                          |
| ------------------------ | -------- | --------------------------------------------- |
| `id`                     | UUID     | Identifiant.                                  |
| `title`                  | string   | Titre du livre.                               |
| `author`                 | string   | Auteur.                                       |
| `isbn`                   | string   | ISBN unique (normalisé).                      |
| `copiesTotal`            | int      | Nombre total d'exemplaires.                   |
| `copiesAvailable`        | int      | Nombre d'exemplaires disponibles (0 à total). |
| `createdAt`, `updatedAt` | datetime | Horodatage.                                   |

---

## Règles métier

1. **ISBN unique et normalisé** : `trim`, suppression des espaces et tirets, mise en
   majuscule ; format ISBN-10 (`^\d{9}[\dX]$`) ou ISBN-13 (`^\d{13}$`). Unicité
   applicative (`BOOK_ISBN_ALREADY_EXISTS`) en plus de la contrainte `@unique`.
2. **Cohérence des exemplaires** :
   - `1 <= copiesTotal <= 1000`.
   - `0 <= copiesAvailable <= copiesTotal`.
   - À la création : `copiesAvailable = copiesTotal`.
   - À la modification de `copiesTotal` : le nombre d'exemplaires empruntés
     (`empruntés = copiesTotal - copiesAvailable`) est conservé ;
     `nouveauDisponible = nouveauTotal - empruntés`. Si `nouveauTotal < empruntés` →
     `BOOK_COPIES_BELOW_LOANED` (`409`).
3. **Suppression** : refusée si le livre possède au moins un prêt (actif ou historique)
   → `BOOK_HAS_LOANS` (`409`), pour préserver l'historique.
4. **Accès** : toutes les routes exigent `authenticate` + `authorize('ADMIN', 'LIBRARIAN')`.

---

## Contrat d'API

Base : `/api/v1/books`. Toutes les réponses suivent l'enveloppe commune.
Pagination et recherche suivent les [conventions transverses](./05-transverse-et-qualite.md).

### 1. Lister les livres

**GET** `/api/v1/books`

Query :

| Param       | Type      | Défaut | Description                                                    |
| ----------- | --------- | ------ | -------------------------------------------------------------- |
| `page`      | int ≥ 1   | `1`    | Page demandée.                                                 |
| `limit`     | int 1–100 | `20`   | Taille de page.                                                |
| `search`    | string    | —      | Recherche insensible à la casse sur `title`, `author`, `isbn`. |
| `available` | bool      | —      | Si `true`, uniquement les livres avec `copiesAvailable > 0`.   |

**200 OK** : `data = { items: Book[], meta: { page, limit, total, totalPages } }`.

Tri par défaut : `title` croissant.

### 2. Détail d'un livre

**GET** `/api/v1/books/:id` (`id` UUID)

**200 OK** : `data` = `Book` (projection `BOOK_VIEW`).
**404** : `BOOK_NOT_FOUND`.

### 3. Créer un livre

**POST** `/api/v1/books`

```json
{
  "title": "Clean Code",
  "author": "Robert C. Martin",
  "isbn": "978-0132350884",
  "copiesTotal": 3
}
```

| Champ         | Validation                                              |
| ------------- | ------------------------------------------------------- |
| `title`       | string, trim, 1 à 200 caractères, requis                |
| `author`      | string, trim, 1 à 150 caractères, requis                |
| `isbn`        | string requis, normalisé puis ISBN-10 ou ISBN-13 valide |
| `copiesTotal` | entier 1–1000, optionnel (défaut `1`)                   |

**201 Created** : `data` = `Book` créé (`copiesAvailable = copiesTotal`).
**Erreurs** : `VALIDATION_ERROR` (`400`), `BOOK_ISBN_ALREADY_EXISTS` (`409`).

### 4. Mettre à jour un livre

**PATCH** `/api/v1/books/:id`

Corps partiel (au moins un champ parmi `title`, `author`, `isbn`, `copiesTotal`), mêmes
règles de validation que la création.

**200 OK** : `data` = `Book` mis à jour.
**Erreurs** : `VALIDATION_ERROR` (`400`), `BOOK_NOT_FOUND` (`404`),
`BOOK_ISBN_ALREADY_EXISTS` (`409`), `BOOK_COPIES_BELOW_LOANED` (`409`).

### 5. Supprimer un livre

**DELETE** `/api/v1/books/:id`

**204 No Content**.
**Erreurs** : `BOOK_NOT_FOUND` (`404`), `BOOK_HAS_LOANS` (`409`).

---

## Codes d'erreur à ajouter (domaine `books`)

| Code                       | HTTP  | Cas                                                     |
| -------------------------- | ----- | ------------------------------------------------------- |
| `BOOK_NOT_FOUND`           | `404` | Aucun livre pour cet identifiant.                       |
| `BOOK_ISBN_ALREADY_EXISTS` | `409` | ISBN déjà présent dans le catalogue.                    |
| `BOOK_COPIES_BELOW_LOANED` | `409` | `copiesTotal` inférieur au nombre d'exemplaires prêtés. |
| `BOOK_HAS_LOANS`           | `409` | Suppression refusée : des prêts référencent le livre.   |

---

## Découpage en couches (fichiers à créer)

| Couche       | Fichiers                                                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Validators   | `src/validators/book.validator.js` (`bookCreateSchema`, `bookUpdateSchema`, `bookListQuerySchema`, `bookIdSchema`)                              |
| Routes       | `src/routes/book.routes.js`, montage `/books` dans `src/routes/index.js`                                                                        |
| Controllers  | `src/controllers/book.controller.js`                                                                                                            |
| Services     | `src/services/book.service.js`                                                                                                                  |
| Rules        | `src/rules/book.isbnAvailable.rule.js`, `book.copiesConsistent.rule.js`, `book.notLoaned.rule.js`                                               |
| Helpers      | `src/helpers/book.helper.js` (recherche paginée, préparation création/mise à jour, garantie d'existence)                                        |
| Builders     | `src/builders/book.builder.js` (`buildBookCreatePayload`, `buildBookUpdatePayload`)                                                             |
| Repositories | `src/repositories/book.repository.js` (`findBooks`, `countBooks`, `findBookById`, `createBook`, `updateBook`, `deleteBook`, `countLoansByBook`) |
| Views        | `src/views/book.view.js` (`BOOK_VIEW`, `BOOK_SUMMARY_VIEW` réutilisée par les prêts)                                                            |
| Erreurs      | `src/errors/codes/book.error.codes.js`, `src/errors/domains/book.errors.js`                                                                     |
| Barrels      | Mise à jour des `index.js` de chaque couche concernée                                                                                           |

---

## Critères d'acceptation

- [ ] CRUD complet fonctionnel, protégé par authentification et rôles.
- [ ] La liste est paginée et la recherche porte sur titre, auteur et ISBN.
- [ ] L'ISBN est normalisé avant validation, stockage et recherche d'unicité.
- [ ] `copiesAvailable` reste toujours compris entre `0` et `copiesTotal`.
- [ ] Diminuer `copiesTotal` sous le nombre d'exemplaires prêtés est refusé.
- [ ] La suppression est refusée si un prêt existe pour le livre.
- [ ] Les erreurs du domaine sont documentées dans `docs/api/books/99-annexes.md` après implémentation.

## Tests prévus

- **Unitaires** : schémas Joi (dont normalisation ISBN), règles d'unicité et de cohérence
  des exemplaires, builders, helper de mise à jour (`copiesAvailable` recalculé).
- **Intégration** : création, doublon ISBN, liste/recherche/pagination, détail, mise à jour
  partielle, baisse de stock, suppression autorisée/refusée.

---

**Dernière mise à jour** : 21 décembre 2026
