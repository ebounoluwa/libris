# 🧱 Layered Backend Architecture — API Bibliothèque

API REST de démonstration illustrant une **architecture backend en couches** (_n-tier_)
appliquée à la gestion d'une bibliothèque : authentification, catalogue de livres,
membres et prêts.

Chaque couche a une responsabilité unique, les dépendances suivent un sens strict et la
persistance est isolée dans les repositories. Le projet sert de support pédagogique pour
une API Express maintenable, avec validation Joi, gestion centralisée des erreurs,
configuration validée au démarrage et tests unitaires et d'intégration.

Ce README est un point d'entrée synthétique : les détails sont dans [docs/](./docs/README.md).

## 🗂 Sommaire

- [Présentation](#-présentation)
- [Fonctionnalités](#-fonctionnalités)
- [Stack technique](#-stack-technique)
- [Prérequis et installation](#-prérequis-et-installation)
- [Démarrage](#-démarrage)
- [Scripts essentiels](#-scripts-essentiels)
- [Documentation](#-documentation)
- [État actuel](#-état-actuel)
- [Contribution](#-contribution)
- [Licence](#-licence)

## 🧭 Présentation

Le projet illustre une architecture en couches classique (_package-by-layer_ + _Service
Layer pattern_) : une route déclare des middlewares et un contrôleur, le contrôleur adapte
HTTP et délègue au service, le service orchestre le cas d'usage, les règles/helpers/builders
portent le métier et les repositories sont la seule couche autorisée à interroger Prisma.

Pour le détail des couches, des dépendances et des conventions :
[Architecture du projet](./docs/architecture/architecture-projet.md).

## ✨ Fonctionnalités

- 🔐 **Authentification et sessions** : inscription, vérification d'email par code OTP,
  connexion avec session persistée, refresh token en cookie `httpOnly`, profil courant,
  changement de mot de passe avec révocation globale des sessions, mot de passe oublié
  (code OTP puis reset token opaque à usage unique) et déconnexion avec révocation.
- 📚 **Catalogue des livres** : liste paginée et recherchable, détail, création, mise à
  jour partielle et suppression, avec ISBN unique normalisé et cohérence des exemplaires.
- 👥 **Membres** : liste paginée, recherchable et filtrable par statut, détail, création,
  mise à jour partielle, suspension/réactivation et suppression refusée si un prêt
  référence le membre, avec email unique normalisé.
- 🔄 **Prêts, retours et amendes** : emprunt avec décrément atomique du stock, retour
  avec réincrément et calcul d'amende au jour de retard entamé, liste filtrable, détail
  et historique par membre, avec contrôles de quota, doublon, suspension et
  disponibilité.
- 🧱 **Socle transverse** : validation Joi, erreurs typées centralisées, mailer
  interchangeable (SMTP, Brevo, fake en test), sécurité HTTP (Helmet, CORS, rate limiting)
  et formatage Prettier avant commit.

Le contrat détaillé des domaines est dans [docs/api/](./docs/api/README.md).

## 🧰 Stack technique

| Technologie                        | Usage                                         |
| ---------------------------------- | --------------------------------------------- |
| Node.js 22+ / Express 5            | Runtime JavaScript et serveur HTTP            |
| PostgreSQL / Prisma 7              | Base de données, modélisation et migrations   |
| Joi                                | Validation des entrées et de la configuration |
| JSON Web Token / argon2            | Authentification et hachage                   |
| Nodemailer / Brevo                 | Envoi d'emails                                |
| Helmet / CORS / express-rate-limit | Sécurité HTTP et limitation de débit          |
| Jest / Supertest                   | Tests unitaires et d'intégration              |
| Prettier / husky / lint-staged     | Formatage et qualité avant commit             |

## 📦 Prérequis et installation

- **Node.js 22+** et npm.
- Une base **PostgreSQL** accessible (locale ou distante).
- Une configuration email fonctionnelle pour recevoir les codes OTP.

1. Copier `.env.example` vers `.env` et renseigner les variables obligatoires (la
   configuration est validée par Joi au démarrage via `src/config/env.js`).
2. Installer les dépendances : `npm install` (génère aussi le client Prisma).
3. Démarrer PostgreSQL avec `config/docker-compose.yml` ou utiliser une base distante.
4. Appliquer les migrations : `npm run db:migrate`.

Aucun script de seed n'est fourni : le premier compte se crée via l'inscription puis se
vérifie avec le code OTP reçu par email. Le rôle `ADMIN` s'attribue depuis Prisma Studio
(`npm run db:studio`). Le détail de la configuration et de l'email est dans
[docs/email/](./docs/email/implementation-email-layered-backend.md).

## 🚦 Démarrage

Lancer le serveur avec `npm run dev` (développement) ou `npm start` (production). Il
écoute par défaut sur `http://localhost:3000` ; les routes métier sont montées sous
`/api/v1` et `GET /` est la sonde publique de disponibilité.

## 📜 Scripts essentiels

| Commande                                   | Description                                              |
| ------------------------------------------ | -------------------------------------------------------- |
| `npm run dev` / `npm start`                | Serveur en développement (watch) ou production           |
| `npm run build`                            | Génère le client Prisma puis applique les migrations     |
| `npm run db:migrate` / `npm run db:deploy` | Crée une migration ou applique les migrations en attente |
| `npm run db:studio`                        | Ouvre Prisma Studio                                      |
| `npm run loans:mark-overdue`               | Bascule les prêts échus en `OVERDUE`                     |
| `npm test`                                 | Suite complète Jest (`unit` + `integration`)             |
| `npm run test:unit`                        | Tests unitaires seuls, sans base ni réseau               |
| `npm run test:integration`                 | Tests d'intégration HTTP et PostgreSQL                   |
| `npm run test:coverage`                    | Couverture de tests                                      |
| `npm run format:check`                     | Vérifie le formatage Prettier                            |

Le détail des scripts et du tooling est dans [docs/testing/](./docs/testing/implementation-jest-layered-backend.md)
et [docs/tooling/](./docs/tooling/implementation-prettier-layered-backend.md).

## 📚 Documentation

| Sujet                                | Document                                                                                                   |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Index général                        | [docs/README.md](./docs/README.md)                                                                         |
| Architecture et dépendances          | [docs/architecture/architecture-projet.md](./docs/architecture/architecture-projet.md)                     |
| API par domaine                      | [docs/api/README.md](./docs/api/README.md)                                                                 |
| Conventions API                      | [docs/api/conventions.md](./docs/api/conventions.md)                                                       |
| Enveloppe et codes d'erreur          | [docs/errors/reference-erreurs.md](./docs/errors/reference-erreurs.md)                                     |
| Validation des données               | [docs/validation/validation-donnees.md](./docs/validation/validation-donnees.md)                           |
| Emails et providers                  | [docs/email/implementation-email-layered-backend.md](./docs/email/implementation-email-layered-backend.md) |
| Tests unitaires et intégration       | [tests/README.md](./tests/README.md)                                                                       |
| Spécifications du MVP                | [docs/specifications/README.md](./docs/specifications/README.md)                                           |
| Workflow et protocole de mise à jour | [docs/internal/ai-update-protocol.md](./docs/internal/ai-update-protocol.md)                               |
| Historique des versions              | [CHANGELOG.md](./CHANGELOG.md)                                                                             |

## 🗺 État actuel

Les quatre domaines du MVP sont implémentés, testés et documentés : **auth**
(11 endpoints), **books** (5 endpoints), **members** (6 endpoints) et **loans**
(5 endpoints), soit **27 endpoints**, avec le script `npm run loans:mark-overdue` pour
basculer les prêts échus en `OVERDUE`. La version courante est `v0.6.0`.

## 🤝 Contribution

Le projet suit un Gitflow simplifié (`main`, `staging`, `develop`) : une branche par tâche
depuis `develop`, commits atomiques `type(scope): description` avec `Refs #<numéro>`,
vérification du formatage et des tests avant commit, puis intégration par étapes après
confirmation. Les règles complètes sont dans le
[protocole de mise à jour](./docs/internal/ai-update-protocol.md).

## 📄 Licence

Projet distribué sous licence **MIT**. Voir le fichier [LICENSE](./LICENSE).
