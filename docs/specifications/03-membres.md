# 👥 Spécification — Gestion des membres

[← Livres](./02-catalogue-livres.md) | [Index des spécifications](./README.md) | [Prêts →](./04-prets.md)

---

## Objectif

Permettre au personnel authentifié (`ADMIN`, `LIBRARIAN`) d'enregistrer, consulter,
modifier, suspendre et supprimer les membres emprunteurs de la bibliothèque.

### Prérequis

- Étape 1 terminée : middleware `authenticate` et `authorize` disponibles.

---

## Modèle de données

Le modèle `Member` existant est utilisé sans changement de schéma :

| Champ    | Type    | Rôle                              |
| -------- | ------- | --------------------------------- |
| `id`     | UUID    | Identifiant.                      |
| `name`   | string  | Nom complet.                      |
| `email`  | string  | Email unique.                     |
| `phone`  | string? | Téléphone optionnel.              |
| `status` | enum    | `ACTIVE` (défaut) ou `SUSPENDED`. |

---

## Règles métier

1. **Email unique et normalisé** (`trim` + minuscule) : unicité applicative
   (`MEMBER_EMAIL_ALREADY_EXISTS`) en plus de la contrainte `@unique`.
2. **Statut** : un membre est créé `ACTIVE`. Il peut être suspendu ou réactivé via un
   endpoint dédié. La suspension bloque les **nouveaux** prêts mais n'annule pas les
   prêts en cours.
3. **Suppression** : refusée si le membre possède au moins un prêt (actif ou historique)
   → `MEMBER_HAS_LOANS` (`409`), pour préserver l'historique.
4. **Accès** : toutes les routes exigent `authenticate` + `authorize('ADMIN', 'LIBRARIAN')`.

---

## Contrat d'API

Base : `/api/v1/members`. Toutes les réponses suivent l'enveloppe commune.
Pagination et recherche suivent les [conventions transverses](./05-transverse-et-qualite.md).

### 1. Lister les membres

**GET** `/api/v1/members`

Query :

| Param    | Type      | Défaut | Description                                            |
| -------- | --------- | ------ | ------------------------------------------------------ |
| `page`   | int ≥ 1   | `1`    | Page demandée.                                         |
| `limit`  | int 1–100 | `20`   | Taille de page.                                        |
| `search` | string    | —      | Recherche insensible à la casse sur `name` et `email`. |
| `status` | enum      | —      | Filtre `ACTIVE` ou `SUSPENDED`.                        |

**200 OK** : `data = { items: Member[], meta: { page, limit, total, totalPages } }`.

Tri par défaut : `name` croissant.

### 2. Détail d'un membre

**GET** `/api/v1/members/:id` (`id` UUID)

**200 OK** : `data` = `Member` (`MEMBER_VIEW`).
**404** : `MEMBER_NOT_FOUND`.

### 3. Créer un membre

**POST** `/api/v1/members`

```json
{
  "name": "Grace Hopper",
  "email": "grace@example.com",
  "phone": "+33123456789"
}
```

| Champ   | Validation                                                                              |
| ------- | --------------------------------------------------------------------------------------- |
| `name`  | string, trim, 2 à 100 caractères, requis                                                |
| `email` | string, trim/minuscule, email valide, requis                                            |
| `phone` | string optionnel, trim, 6 à 20 caractères (chiffres, `+`, espaces, tirets, parenthèses) |

**201 Created** : `data` = `Member` créé (`status: 'ACTIVE'`).
**Erreurs** : `VALIDATION_ERROR` (`400`), `MEMBER_EMAIL_ALREADY_EXISTS` (`409`).

### 4. Mettre à jour un membre

**PATCH** `/api/v1/members/:id`

Corps partiel (au moins un champ parmi `name`, `email`, `phone`). `phone: null` permet
d'effacer le téléphone.

**200 OK** : `data` = `Member` mis à jour.
**Erreurs** : `VALIDATION_ERROR` (`400`), `MEMBER_NOT_FOUND` (`404`),
`MEMBER_EMAIL_ALREADY_EXISTS` (`409`).

### 5. Changer le statut d'un membre

**PATCH** `/api/v1/members/:id/status`

```json
{ "status": "SUSPENDED" }
```

| Champ    | Validation                      |
| -------- | ------------------------------- |
| `status` | `ACTIVE` ou `SUSPENDED`, requis |

**200 OK** : `data` = `Member` avec le nouveau statut.
**Erreurs** : `VALIDATION_ERROR` (`400`), `MEMBER_NOT_FOUND` (`404`).

### 6. Supprimer un membre

**DELETE** `/api/v1/members/:id`

**204 No Content**.
**Erreurs** : `MEMBER_NOT_FOUND` (`404`), `MEMBER_HAS_LOANS` (`409`).

---

## Codes d'erreur à ajouter (domaine `members`)

| Code                          | HTTP  | Cas                                                                   |
| ----------------------------- | ----- | --------------------------------------------------------------------- |
| `MEMBER_NOT_FOUND`            | `404` | Aucun membre pour cet identifiant.                                    |
| `MEMBER_EMAIL_ALREADY_EXISTS` | `409` | Email déjà utilisé par un autre membre.                               |
| `MEMBER_SUSPENDED`            | `409` | Opération refusée car le membre est suspendu (utilisé par les prêts). |
| `MEMBER_HAS_LOANS`            | `409` | Suppression refusée : des prêts référencent le membre.                |

---

## Découpage en couches (fichiers à créer)

| Couche       | Fichiers                                                                                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Validators   | `src/validators/member.validator.js` (`memberCreateSchema`, `memberUpdateSchema`, `memberStatusSchema`, `memberListQuerySchema`, `memberIdSchema`)              |
| Routes       | `src/routes/member.routes.js`, montage `/members` dans `src/routes/index.js`                                                                                    |
| Controllers  | `src/controllers/member.controller.js`                                                                                                                          |
| Services     | `src/services/member.service.js`                                                                                                                                |
| Rules        | `src/rules/member.rules.js` (`ensureMemberExists`, `ensureMemberEmailAvailable`, `ensureMemberNotLoaned`)                                                       |
| Helpers      | `src/helpers/member.helper.js` (recherche paginée, préparation création/mise à jour, garantie d'existence)                                                      |
| Builders     | `src/builders/member.builder.js` (`buildMemberCreatePayload`, `buildMemberUpdatePayload`)                                                                       |
| Repositories | `src/repositories/member.repository.js` (`findMembers`, `countMembers`, `findMemberById`, `createMember`, `updateMember`, `deleteMember`, `countLoansByMember`) |
| Views        | `src/views/member.view.js` (`MEMBER_VIEW`, `MEMBER_SUMMARY_VIEW` réutilisée par les prêts)                                                                      |
| Erreurs      | `src/errors/codes/member.error.codes.js`, `src/errors/domains/member.errors.js`                                                                                 |
| Barrels      | Mise à jour des `index.js` de chaque couche concernée                                                                                                           |

> La route `GET /api/v1/members/:id/loans` (historique des prêts d'un membre) est
> implémentée avec le domaine `loans` ; voir [04-prets.md](./04-prets.md).

---

## Critères d'acceptation

- [ ] CRUD complet fonctionnel, protégé par authentification et rôles.
- [ ] La liste est paginée, filtrable par statut et la recherche porte sur nom et email.
- [ ] L'email est normalisé avant validation, stockage et recherche d'unicité.
- [ ] Un membre est créé `ACTIVE` et peut être suspendu puis réactivé.
- [ ] La suppression est refusée si un prêt existe pour le membre.
- [ ] Les erreurs du domaine sont documentées dans `docs/api/members/99-annexes.md` après implémentation.

## Tests prévus

- **Unitaires** : schémas Joi (dont normalisation email), règles d'unicité et de
  suppression, builders, helper de mise à jour, changement de statut.
- **Intégration** : création, doublon email, liste/recherche/filtre/pagination, détail,
  mise à jour partielle, suspension/réactivation, suppression autorisée/refusée.

---

**Dernière mise à jour** : 21 décembre 2026
