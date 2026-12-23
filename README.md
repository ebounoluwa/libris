# Layered Backend Architecture

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Tests](https://img.shields.io/badge/tests-Jest%20%2B%20Supertest-C21325?logo=jest&logoColor=white)](https://jestjs.io/)
[![Licence](https://img.shields.io/badge/licence-MIT-green.svg)](LICENSE)

API backend de démonstration illustrant une **architecture en couches** (_n-tier_)
appliquée à un domaine métier de gestion de bibliothèque (catalogue de livres,
membres et prêts).

Chaque couche a une responsabilité unique, les dépendances vont dans un seul sens
et la persistance est isolée dans les repositories.

> Ce projet illustre une architecture en couches classique (`package-by-layer` +
> _Service Layer pattern_). Ce **n'est pas** une implémentation Clean/Hexagonal
> stricte. Les frontières et le sens des dépendances sont détaillés dans
> [`docs/architecture/architecture-projet.md`](docs/architecture/architecture-projet.md).

## Sommaire

- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Architecture](#architecture)
- [Structure du projet](#structure-du-projet)
- [Prérequis](#prérequis)
- [Installation et configuration](#installation-et-configuration)
- [Démarrage rapide](#démarrage-rapide)
- [Endpoints de l'API](#endpoints-de-lapi)
- [Scripts npm](#scripts-npm)
- [Tests](#tests)
- [Documentation](#documentation)
- [Licence](#licence)

## Fonctionnalités

| Domaine   | État          | Périmètre                                                                                                                                           |
| --------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth`    | ✅ Implémenté | Inscription, vérification d'email par OTP, renvoi de code, connexion, profil courant, rafraîchissement de session, déconnexion, sessions persistées |
| `books`   | ✅ Implémenté | Catalogue des livres : liste paginée et recherchable, détail, création, mise à jour partielle, suppression                                          |
| `members` | 🚧 À venir    | Modèle Prisma et spécifications présents ; API non implémentée                                                                                      |
| `loans`   | 🚧 À venir    | Modèle Prisma et spécifications présents ; API non implémentée                                                                                      |

Points transverse déjà en place :

- configuration d'environnement validée au démarrage avec Joi ;
- gestion centralisée des erreurs (`AppError`, codes et réponses JSON normalisées) ;
- validation des requêtes (Joi) et rate limiting sur les routes publiques ;
- sécurité HTTP (Helmet, CORS en liste blanche, cookies `httpOnly`, argon2, JWT) ;
- envoi d'emails découplé du fournisseur (SMTP ou Brevo, provider factice en test) ;
- tests unitaires et d'intégration Jest + Supertest ;
- formatage Prettier automatique au commit (husky + lint-staged).

Le détail des évolutions est consigné dans [`CHANGELOG.md`](CHANGELOG.md).

## Stack technique

| Domaine          | Technologie                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------------- |
| Runtime          | Node.js >= 22                                                                               |
| Framework HTTP   | Express 5                                                                                   |
| Base de données  | PostgreSQL 16 (ou service managé compatible)                                                |
| ORM              | Prisma 7 (`@prisma/adapter-pg`)                                                             |
| Validation       | Joi                                                                                         |
| Authentification | JWT (access token Bearer + refresh token en cookie `httpOnly`), argon2, sessions persistées |
| Sécurité         | Helmet, CORS en liste blanche, express-rate-limit                                           |
| Email            | Nodemailer (SMTP) et API Brevo                                                              |
| Tests            | Jest + Supertest                                                                            |
| Qualité          | Prettier, husky, lint-staged                                                                |

## Architecture

```text
HTTP
 ↓
routes → middlewares / validators
 ↓
controllers          (adaptation HTTP)
 ↓
services             (orchestration d'un cas d'usage)
 ↓
rules / helpers / builders   (métier)
 ↓
repositories         (accès aux données)
 ↓
lib/prisma → PostgreSQL
```

| Couche          | Responsabilité unique                                                              |
| --------------- | ---------------------------------------------------------------------------------- |
| `routes/`       | Déclarer les endpoints et brancher les middlewares.                                |
| `middlewares/`  | Traitement transversal HTTP (authentification, autorisation, validation, erreurs). |
| `validators/`   | Vérifier la forme des entrées (Joi).                                               |
| `controllers/`  | Lire `req`, appeler un service, écrire `res`.                                      |
| `services/`     | Orchestrer un cas d'usage et enchaîner les opérations.                             |
| `repositories/` | Seule couche autorisée à parler à Prisma.                                          |
| `rules/`        | Vérifier une règle métier et lever une erreur typée.                               |
| `helpers/`      | Porter un traitement métier réutilisable.                                          |
| `builders/`     | Assembler un objet prêt à persister.                                               |
| `views/`        | Définir les projections de lecture (`select`) utilisées par les repositories.      |
| `utils/`        | Fonctions techniques génériques (dates, crypto, JWT, cookies…).                    |
| `errors/`       | `AppError`, codes d'erreur et fabriques associées.                                 |
| `integrations/` | Adaptateurs vers des systèmes externes (email, templates…).                        |
| `constants/`    | Valeurs partagées (statuts HTTP, enums…).                                          |

Les contrôleurs, services et repositories communiquent via les barrels (`index.js`)
de chaque couche. Aucune règle métier ne fuit dans les routes ou les contrôleurs.

## Structure du projet

```text
.
├── config/
│   ├── .editorconfig
│   ├── .prettierignore
│   ├── .prettierrc
│   ├── docker-compose.yml     # PostgreSQL local (port hôte 5433)
│   └── prisma.config.js
├── docs/                      # documentation API, architecture, erreurs, tests…
├── lib/prisma.js              # client Prisma (frontière d'I/O)
├── prisma/
│   ├── migrations/            # migrations SQL versionnées
│   └── schema.prisma          # User, UserSession, OtpCode, Book, Member, Loan
├── scripts/
│   └── server.js              # point d'entrée HTTP
├── src/
│   ├── app.js                 # assemblage Express
│   ├── builders/
│   ├── config/                # configuration validée (Joi)
│   ├── constants/
│   ├── controllers/
│   ├── errors/
│   ├── helpers/
│   ├── integrations/          # email : providers SMTP/Brevo, templates, mailer
│   ├── middlewares/
│   ├── repositories/
│   ├── routes/
│   ├── rules/
│   ├── services/              # orchestration + notifications
│   ├── utils/
│   ├── validators/
│   └── views/                 # projections de lecture (select)
├── tests/                     # unitaires, intégration, fixtures, fakes, helpers
├── .env.example               # modèle de configuration locale
├── .env.test.example          # modèle de configuration des tests d'intégration
├── CHANGELOG.md
├── jest.config.js
├── LICENSE
└── package.json
```

## Prérequis

- **Node.js >= 22** et npm ;
- une base **PostgreSQL** accessible (locale via Docker ou distante type Neon/Supabase) ;
- les variables d'environnement obligatoires renseignées (voir ci-dessous) ;
- pour l'inscription : une configuration email fonctionnelle (`EMAIL_PROVIDER=smtp` ou `brevo`).

## Installation et configuration

```bash
cp .env.example .env      # renseigner DATABASE_URL, secrets JWT, configuration email
npm install               # installe les dépendances et génère le client Prisma
```

### Base de données

Avec Docker (recommandé pour le développement local) :

```bash
docker compose -f config/docker-compose.yml up -d
```

Le conteneur expose PostgreSQL sur le port **5433** avec les identifiants suivants :

```text
postgresql://user:password@localhost:5433/layered_backend?schema=public
```

Pour une base distante (Neon, Supabase…), remplacez simplement `DATABASE_URL` par
la chaîne de connexion fournie et ignorez l'étape Docker.

### Variables d'environnement

La configuration est chargée et validée par [`src/config/env.js`](src/config/env.js) ;
l'application refuse de démarrer si une variable requise est absente ou invalide.
La liste complète figure dans [`.env.example`](.env.example).

| Variable                                                 | Requise    | Défaut         | Rôle                                                        |
| -------------------------------------------------------- | ---------- | -------------- | ----------------------------------------------------------- |
| `NODE_ENV`                                               | non        | `development`  | `development`, `production` ou `test`                       |
| `PORT`                                                   | non        | `3000`         | Port HTTP du serveur                                        |
| `DATABASE_URL`                                           | oui        | —              | Chaîne de connexion PostgreSQL                              |
| `JWT_ACCESS_SECRET`                                      | oui        | —              | Secret de signature des access tokens (32 caractères min.)  |
| `JWT_REFRESH_SECRET`                                     | oui        | —              | Secret de signature des refresh tokens (32 caractères min.) |
| `JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN`       | non        | `15m` / `7d`   | Durée de vie des jetons                                     |
| `SESSION_EXPIRES_IN`                                     | non        | `12h`          | Durée de vie de la session persistée                        |
| `REFRESH_COOKIE_NAME`                                    | non        | `refreshToken` | Nom du cookie `httpOnly` du refresh token                   |
| `EMAIL_PROVIDER`                                         | non        | `smtp`         | `smtp` ou `brevo` (`fake` en test)                          |
| `EMAIL_FROM`                                             | oui        | —              | Adresse expéditrice des emails                              |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`   | si `smtp`  | —              | Paramètres du serveur SMTP                                  |
| `EMAIL_API_KEY`                                          | si `brevo` | —              | Clé API Brevo                                               |
| `ALLOWED_ORIGINS` / `FRONTEND_URL`                       | non        | —              | Origines autorisées par CORS (séparées par des virgules)    |
| `OTP_CODE_LENGTH`, `OTP_MAX_ATTEMPTS`, `OTP_TTL_MINUTES` | non        | `6`, `5`, `10` | Paramètres des codes de vérification                        |
| `RATE_LIMIT_WINDOW_MINUTES` / `RATE_LIMIT_AUTH_MAX`      | non        | `15` / `10`    | Fenêtre et quota du rate limiting des routes publiques      |
| `ARGON2_*`                                               | non        | valeurs argon2 | Coûts de hachage argon2                                     |

### Migrations

```bash
npm run db:migrate        # applique/crée les migrations en développement
npm run db:deploy         # applique les migrations en attente (production/CI)
```

Aucun script de seed n'est fourni : le premier compte se crée via l'API
d'inscription (`POST /api/v1/auth/register`), puis se vérifie avec le code OTP reçu
par email. Un compte créé a le rôle `LIBRARIAN` par défaut ; pour obtenir un compte
`ADMIN`, modifiez la colonne `role` dans `User` (par exemple avec `npm run db:studio`).

## Démarrage rapide

```bash
npm run dev               # serveur en mode watch : http://localhost:3000
```

Le serveur expose `GET /` (« API is running ») et monte l'API sous `/api/v1`.

### Parcours de vérification

1. Inscrire un bibliothécaire :

   ```bash
   curl -X POST http://localhost:3000/api/v1/auth/register \
     -H "Content-Type: application/json" \
     -d '{
       "name": "Ada Lovelace",
       "email": "ada@example.com",
       "password": "Motdepasse-solide1!"
     }'
   ```

2. Vérifier l'adresse avec le code à 6 chiffres reçu par email :

   ```bash
   curl -X POST http://localhost:3000/api/v1/auth/verify-email \
     -H "Content-Type: application/json" \
     -d '{ "email": "ada@example.com", "code": "123456" }'
   ```

3. Se connecter et conserver le cookie de refresh :

   ```bash
   curl -i -c cookies.txt -X POST http://localhost:3000/api/v1/auth/login \
     -H "Content-Type: application/json" \
     -d '{ "email": "ada@example.com", "password": "Motdepasse-solide1!" }'
   ```

   L'access token est renvoyé dans `data.accessToken` ; le refresh token est posé
   dans un cookie `httpOnly`.

4. Créer et lister un livre :

   ```bash
   curl -X POST http://localhost:3000/api/v1/books \
     -H "Authorization: Bearer <accessToken>" \
     -H "Content-Type: application/json" \
     -d '{
       "title": "Clean Code",
       "author": "Robert C. Martin",
       "isbn": "978-0-13-235088-4",
       "copiesTotal": 3
     }'
   ```

Des exemples détaillés sont disponibles dans les guides
[`auth`](docs/api/auth/GUIDE.md) et [`books`](docs/api/books/GUIDE.md).

## Endpoints de l'API

Base URL locale : `http://localhost:3000` — préfixe : `/api/v1`.
Les réponses de succès sont enveloppées dans
`{ "success", "statusCode", "message", "data" }` ; les erreurs suivent le contrat
décrit dans [`docs/errors/reference-erreurs.md`](docs/errors/reference-erreurs.md).

### Système

| Méthode | Chemin | Accès  | Description                                 |
| ------- | ------ | ------ | ------------------------------------------- |
| `GET`   | `/`    | Public | Sonde de disponibilité (« API is running ») |

### Authentification (`/api/v1/auth`)

| Méthode | Chemin          | Accès           | Description                                                     |
| ------- | --------------- | --------------- | --------------------------------------------------------------- |
| `POST`  | `/register`     | Public, limité  | Inscrit un utilisateur (`LIBRARIAN`) et envoie un code OTP      |
| `POST`  | `/verify-email` | Public, limité  | Vérifie l'adresse email avec le code OTP                        |
| `POST`  | `/resend-otp`   | Public, limité  | Renvoie un nouveau code de vérification (réponse générique)     |
| `POST`  | `/login`        | Public, limité  | Authentifie, crée une session et pose le cookie de refresh      |
| `GET`   | `/me`           | Authentifié     | Retourne le profil public de l'utilisateur et sa session active |
| `POST`  | `/refresh`      | Cookie refresh  | Émet un nouvel access token pour la session courante            |
| `POST`  | `/logout`       | Jeton ou cookie | Révoque la session courante et efface le cookie                 |

### Catalogue (`/api/v1/books`)

Toutes les routes exigent un access token valide et un rôle `ADMIN` ou `LIBRARIAN`.

| Méthode  | Chemin | Description                                                                       |
| -------- | ------ | --------------------------------------------------------------------------------- |
| `GET`    | `/`    | Liste paginée (`page`, `limit`) avec recherche (`search`) et filtre (`available`) |
| `GET`    | `/:id` | Détail d'un livre                                                                 |
| `POST`   | `/`    | Crée un livre (ISBN normalisé et unique, `copiesTotal` par défaut à `1`)          |
| `PATCH`  | `/:id` | Met à jour partiellement un livre                                                 |
| `DELETE` | `/:id` | Supprime un livre sans prêt associé                                               |

## Scripts npm

| Commande                   | Description                                                 |
| -------------------------- | ----------------------------------------------------------- |
| `npm run dev`              | Serveur en développement (`node --watch`)                   |
| `npm start`                | Serveur en production                                       |
| `npm run build`            | `prisma generate` puis `prisma migrate deploy`              |
| `npm run db:generate`      | Génère le client Prisma                                     |
| `npm run db:migrate`       | Crée/applique une migration en développement                |
| `npm run db:deploy`        | Applique les migrations en attente                          |
| `npm run db:push`          | Pousse le schéma sans migration                             |
| `npm run db:studio`        | Ouvre Prisma Studio                                         |
| `npm test`                 | Suite complète Jest (`unit` + `integration`, `--runInBand`) |
| `npm run test:unit`        | Tests unitaires uniquement, sans base ni réseau             |
| `npm run test:unit:watch`  | Tests unitaires en mode watch                               |
| `npm run test:integration` | Tests d'intégration HTTP et base PostgreSQL                 |
| `npm run test:watch`       | Suite complète en mode watch                                |
| `npm run test:coverage`    | Suite complète avec rapport de couverture                   |
| `npm run test:ci`          | Suite complète en mode CI (`--ci --coverage --runInBand`)   |
| `npm run format`           | Formate tout le dépôt avec Prettier                         |
| `npm run format:check`     | Vérifie la conformité Prettier sans écrire                  |

À l'installation, `postinstall` génère le client Prisma et `prepare` installe les
hooks husky. Avant chaque commit, **lint-staged** formate avec Prettier les fichiers
JavaScript, JSON, Markdown, HTML et CSS modifiés.

## Tests

La suite est scindée en deux projets Jest :

- **`unit`** : logique isolée avec dépendances mockées, sans base ni réseau ;
- **`integration`** : routes HTTP réelles via Supertest et repositories Prisma contre
  une vraie base PostgreSQL.

```bash
npm run test:unit         # aucun fichier .env.test requis
cp .env.test.example .env.test   # pour les tests d'intégration (fichier gitignoré)
npm run test:integration
npm test
npm run test:coverage     # rapport HTML dans coverage/lcov-report/index.html
```

Les tests d'intégration utilisent `.env.test` s'il existe, sinon `.env` ;
`DATABASE_URL` est obligatoire et `EMAIL_PROVIDER=fake` capture les emails sans envoi
réel. Le seuil global de couverture est fixé à **70 %** sur les statements, branches,
fonctions et lignes. L'organisation détaillée est décrite dans
[`tests/README.md`](tests/README.md).

## Documentation

La documentation complète est indexée dans [`docs/README.md`](docs/README.md).

- **API** : [organisation par domaine](docs/api/README.md),
  [conventions](docs/api/conventions.md),
  [auth](docs/api/auth/README.md) ([guide](docs/api/auth/GUIDE.md),
  [endpoints](docs/api/auth/01-authentication.md)),
  [books](docs/api/books/README.md) ([guide](docs/api/books/GUIDE.md),
  [endpoints](docs/api/books/01-catalogue.md))
- **Architecture** : [architecture en couches](docs/architecture/architecture-projet.md)
- **Erreurs** : [référence des erreurs](docs/errors/reference-erreurs.md),
  [gestion centralisée](docs/errors/guide-gestion-erreurs-centralisee.md),
  [implémentation](docs/errors/implementation-erreurs-layered-backend.md)
- **Validation** : [guide Joi](docs/validation/guide-validation.md),
  [implémentation](docs/validation/validation-donnees.md)
- **Email** : [guide d'intégration](docs/email/guide-integration-email.md),
  [implémentation](docs/email/implementation-email-layered-backend.md)
- **Tests** : [guide Jest](docs/testing/guide-integration-jest.md),
  [implémentation](docs/testing/implementation-jest-layered-backend.md),
  [`tests/README.md`](tests/README.md)
- **Tooling** : [guide Prettier](docs/tooling/guide-integration-prettier.md),
  [implémentation](docs/tooling/implementation-prettier-layered-backend.md)
- **Spécifications MVP** : [`docs/specifications/README.md`](docs/specifications/README.md)
- **Processus interne** : [protocole de mise à jour](docs/internal/ai-update-protocol.md)
- **Historique des versions** : [`CHANGELOG.md`](CHANGELOG.md)

## Licence

Ce projet est distribué sous licence **MIT** — voir le fichier [`LICENSE`](LICENSE).
