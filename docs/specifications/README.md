# 📋 Spécifications fonctionnelles — MVP

[← Index documentation](../README.md)

Cette section décrit le **périmètre fonctionnel cible du MVP** de l'API de gestion de
prêts de bibliothèque, fonctionnalité par fonctionnalité, avant son implémentation.

> [!NOTE]
> Ces documents sont des **spécifications cibles** : ils décrivent le contrat prévu
> (endpoints, règles métier, erreurs, découpage en couches) et non des fonctionnalités
> déjà disponibles. La documentation des endpoints réellement implémentés reste dans
> `docs/api/<domaine>/` et n'est mise à jour qu'au moment de l'implémentation,
> conformément au [protocole IA](../internal/ai-update-protocol.md).

---

## 🎯 Objectif du MVP

Permettre au personnel d'une bibliothèque de :

1. S'authentifier de manière sûre (compte personnel, session JWT).
2. Gérer le catalogue des livres (créer, consulter, rechercher, modifier, supprimer).
3. Gérer les membres emprunteurs (créer, consulter, modifier, suspendre).
4. Enregistrer les emprunts et les retours, avec application des règles métier
   (disponibilité, quota, échéance, retards, amendes).

### Hors périmètre MVP

- Réservations et file d'attente.
- Notifications automatiques de retard par email.
- Paiement d'amendes et suivi comptable.
- Import/export CSV du catalogue.
- Gestion multi-utilisateurs avancée (CRUD des comptes du personnel, permissions fines).
- Statistiques et tableau de bord.

---

## 🗺️ Étapes d'implémentation

L'ordre respecte les dépendances entre domaines : chaque étape produit un incrément
testé et documenté.

| Étape | Fonctionnalité               | Spécification                                                | Statut actuel                                          |
| ----- | ---------------------------- | ------------------------------------------------------------ | ------------------------------------------------------ |
| 1     | Authentification et sessions | [01-authentification.md](./01-authentification.md)           | Implémenté                                             |
| 2     | Catalogue des livres         | [02-catalogue-livres.md](./02-catalogue-livres.md)           | Implémenté                                             |
| 3     | Gestion des membres          | [03-membres.md](./03-membres.md)                             | Implémenté                                             |
| 4     | Prêts, retours et amendes    | [04-prets.md](./04-prets.md)                                 | Implémenté                                             |
| 5     | Socle transverse et qualité  | [05-transverse-et-qualite.md](./05-transverse-et-qualite.md) | Implémenté (appliqué progressivement aux étapes 1 à 4) |

> L'étape 5 regroupe les sujets transverses (configuration, schéma Prisma, pagination,
> middlewares d'autorisation, seed, tests, documentation). Chaque étape 1 à 4 applique
> la partie transverse qui la concerne au moment où elle est implémentée.

---

## 🧭 Principes transverses applicables à chaque étape

- **Architecture en couches** : respect strict du sens des dépendances décrit dans
  [`docs/architecture/architecture-projet.md`](../architecture/architecture-projet.md).
  Une règle métier vit dans `rules/`, un traitement réutilisable dans `helpers/`, un
  assemblage dans `builders/`, l'accès aux données dans `repositories/` (seul à importer
  Prisma), l'orchestration linéaire dans `services/`.
- **Convention de nommage** : un fichier par domaine et par couche
  (`<domaine>.<couche>.js`) ; les règles métier d'un domaine sont regroupées dans
  `rules/<domaine>.rules.js`.
- **Validation** : schémas Joi dans `validators/`, branchés par `middlewares.validate`.
  Aucune règle métier dans les validators (uniquement la forme des entrées).
- **Erreurs** : erreurs typées levées par les couches métier, codes stables dans
  `errors/codes/`, fabriques dans `errors/domains/`, traduction HTTP uniquement dans
  `middlewares/errorHandler`.
- **Réponses** : enveloppe commune `{ success, statusCode, message, data }`.
- **Sécurité** : toutes les routes métier (hors `/auth`) exigent un access token valide
  (`Authorization: Bearer <token>`) et un rôle autorisé.
- **Documentation et changelog** : à chaque endpoint ou comportement livré, appliquer la
  checklist du [protocole IA](../internal/ai-update-protocol.md).

---

## 📚 Liste des spécifications

- 🔐 [**01-authentification.md**](./01-authentification.md) — Login, session persistée
  (`UserSession`), vérification d'email, rafraîchissement, déconnexion, changement de mot
  de passe, mot de passe oublié/réinitialisation, évolutions futures (seed admin).
- 📚 [**02-catalogue-livres.md**](./02-catalogue-livres.md) — CRUD et recherche des livres,
  gestion des exemplaires.
- 👥 [**03-membres.md**](./03-membres.md) — CRUD, recherche et statut des membres.
- 🔄 [**04-prets.md**](./04-prets.md) — Emprunt, retour, quota, disponibilité, retards et amendes.
- 🛠️ [**05-transverse-et-qualite.md**](./05-transverse-et-qualite.md) — Variables
  d'environnement, schéma Prisma, pagination, erreurs, seed, tests et critères de fin.

---

**Dernière mise à jour** : 24 décembre 2026
