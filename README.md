# 🧱 Layered Backend Architecture — API Bibliothèque

API REST de démonstration illustrant une **architecture backend en couches** (_n-tier_)
appliquée à la gestion d'une bibliothèque : catalogue de livres, membres et prêts.

Chaque couche a une responsabilité unique, les dépendances suivent un sens strict et la
persistance est isolée dans les repositories. Le projet illustre une architecture en
couches classique (_package-by-layer_ + _Service Layer pattern_), pas une architecture
Clean ou Hexagonale stricte.

## 🗂 Sommaire

- [Présentation](#-présentation)
- [Objectifs](#-objectifs)
- [Fonctionnalités](#-fonctionnalités)
- [Modèle métier](#-modèle-métier)
- [Stack technique](#-stack-technique)
- [Architecture](#-architecture)
- [Arborescence](#-arborescence)
- [Installation](#-installation)
- [Configuration](#-configuration)
- [Démarrage](#-démarrage)
- [Scripts disponibles](#-scripts-disponibles)
- [API](#-api)
- [Sécurité](#-sécurité)
- [Tests](#-tests)
- [Documentation](#-documentation)
- [Workflow de contribution](#-workflow-de-contribution)
- [État actuel et pistes d'amélioration](#-état-actuel-et-pistes-damélioration)
- [Licence](#-licence)

## 🧭 Présentation

Le projet applique une séparation stricte des responsabilités : une route déclare un
chemin, des middlewares et un contrôleur ; le contrôleur adapte HTTP et délègue au
service ; le service orchestre le cas d'usage ; les règles, helpers et builders portent
le métier ; les repositories sont la seule couche autorisée à interroger Prisma.

Il sert de support pédagogique pour une API Express maintenable : validation Joi
centralisée, gestion cohérente des erreurs, configuration validée au démarrage, sécurité
HTTP et tests unitaires et d'intégration.

## 🎯 Objectifs

### ✅ Objectifs fonctionnels

- Inscrire un utilisateur, vérifier son adresse email par code OTP et gérer sa session.
- Protéger les routes par authentification, rôle et session active.
- Offrir un catalogue de livres complet : liste paginée et recherchable, détail, création,
  mise à jour partielle et suppression.
- Garantir la cohérence du catalogue : ISBN unique normalisé, exemplaires cohérents,
  suppression bloquée si des prêts référencent le livre.
- Préparer les domaines `members` et `loans` via le schéma Prisma et les spécifications.

### 🛠 Objectifs techniques

- Séparer strictement les couches HTTP, métier, orchestration et accès aux données.
- Centraliser la validation, les erreurs et la configuration.
- Sécuriser les échanges avec argon2 et des JWT, et abstraire l'envoi d'emails.
- Fournir une suite de tests fiable et une documentation à jour.

## ✨ Fonctionnalités

### 🔐 Authentification et sessions

- Inscription avec mot de passe renforcé et envoi d'un code OTP par email.
- Vérification d'email, renvoi de code et connexion avec session persistée.
- Access token JWT, refresh token en cookie `httpOnly` et rafraîchissement de session.
- Consultation du profil courant et déconnexion avec révocation de la session.
- Rate limiting sur les routes publiques d'authentification.

### 📚 Catalogue des livres

- Liste paginée, recherche insensible à la casse et filtre sur la disponibilité.
- Détail, création, mise à jour partielle et suppression.
- ISBN normalisé et unique, gestion cohérente des exemplaires.
- Accès réservé aux rôles `ADMIN` et `LIBRARIAN`.

### 🧱 Socle transverse

- Configuration validée avec Joi et erreurs centralisées.
- Fournisseur email interchangeable : SMTP, Brevo ou fake en test.
- Sécurité HTTP : Helmet, CORS en liste blanche, cookies `httpOnly`.
- Formatage Prettier automatique avant chaque commit.

### 🚧 Domaines à venir

- **Members** : modèle Prisma et spécifications présents, API à implémenter.
- **Loans** : modèles Prisma et relations présents, règles et endpoints à développer.

## 🧩 Modèle métier

| Modèle        | Rôle                         | Champs principaux                                                                       |
| ------------- | ---------------------------- | --------------------------------------------------------------------------------------- |
| `User`        | Personnel de la bibliothèque | `id`, `email`, `passwordHash`, `name`, `role`, `emailVerified`, `tokenVersion`          |
| `UserSession` | Session persistée            | `id`, `sessionIdHash`, `userId`, `expiresAt`, `revokedAt`                               |
| `OtpCode`     | Code OTP haché               | `id`, `userId`, `codeHash`, `purpose`, `attempts`, `expiresAt`, `consumedAt`            |
| `Book`        | Livre du catalogue           | `id`, `title`, `author`, `isbn`, `copiesTotal`, `copiesAvailable`                       |
| `Member`      | Membre emprunteur            | `id`, `name`, `email`, `phone`, `status`                                                |
| `Loan`        | Prêt d'un livre              | `id`, `bookId`, `memberId`, `status`, `borrowedAt`, `dueAt`, `returnedAt`, `fineAmount` |

Énumérations : `Role` (`ADMIN`, `LIBRARIAN`), `MemberStatus` (`ACTIVE`, `SUSPENDED`),
`LoanStatus` (`ACTIVE`, `RETURNED`, `OVERDUE`) et `OtpPurpose`.

## 🧰 Stack technique

| Technologie                        | Usage                                         |
| ---------------------------------- | --------------------------------------------- |
| Node.js 22+                        | Runtime JavaScript                            |
| Express 5                          | Serveur HTTP et routage                       |
| PostgreSQL / Prisma 7              | Base de données, modélisation et migrations   |
| Joi                                | Validation des entrées et de la configuration |
| JSON Web Token / argon2            | Authentification et hachage                   |
| Nodemailer / Brevo                 | Envoi d'emails                                |
| Helmet / CORS / express-rate-limit | Sécurité HTTP et limitation de débit          |
| Jest / Supertest                   | Tests unitaires et d'intégration              |
| Prettier / husky / lint-staged     | Formatage et qualité avant commit             |

## 🏗 Architecture

La requête traverse les routes, les middlewares, les contrôleurs, les services puis les
règles, helpers, builders et repositories avant d'atteindre Prisma.

| Dossier                                       | Responsabilité                                                           |
| --------------------------------------------- | ------------------------------------------------------------------------ |
| `src/routes/`                                 | Déclaration des endpoints et enchaînement des middlewares                |
| `src/middlewares/`                            | Authentification, autorisation, validation, erreurs, limitations         |
| `src/controllers/`                            | Adaptation HTTP : lire la requête, appeler le service, écrire la réponse |
| `src/services/`                               | Orchestration des cas d'usage et notifications                           |
| `src/rules/`                                  | Vérifications métier pures qui lèvent des erreurs typées                 |
| `src/helpers/`                                | Traitements métier réutilisables                                         |
| `src/builders/`                               | Assemblage des payloads de persistance                                   |
| `src/views/`                                  | Projections de lecture utilisées par les repositories                    |
| `src/repositories/`                           | Seule couche autorisée à interroger Prisma                               |
| `src/validators/`                             | Schémas Joi                                                              |
| `src/errors/`                                 | `AppError`, codes et fabriques d'erreurs                                 |
| `src/integrations/`                           | Adaptateurs externes, notamment le mailer et les providers email         |
| `src/config/`, `src/constants/`, `src/utils/` | Configuration, valeurs partagées, utilitaires techniques                 |

Principes clés : aucun contrôleur n'accède à Prisma, aucun service ne manipule `req` ou
`res`, les règles restent indépendantes d'Express et de la base, et chaque couche expose
un barrel `index.js`.

## 📁 Arborescence

| Élément                                                                 | Contenu                                                      |
| ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| `src/app.js`, `scripts/server.js`                                       | Assemblage Express et point d'entrée HTTP                    |
| `lib/prisma.js`, `prisma/`                                              | Client Prisma, schéma et migrations SQL                      |
| `src/routes/`, `src/controllers/`, `src/services/`, `src/repositories/` | Chaîne principale de traitement                              |
| `src/validators/`, `src/views/`, `src/errors/`                          | Validation, projections et erreurs                           |
| `src/rules/`, `src/helpers/`, `src/builders/`                           | Logique métier et assemblage                                 |
| `src/integrations/`, `src/config/`, `src/constants/`, `src/utils/`      | Intégrations, configuration et utilitaires                   |
| `tests/`, `docs/`, `config/`                                            | Tests, documentation et outillage (Docker, Prettier, Prisma) |

## 📦 Prérequis

- **Node.js 22+** et npm.
- Une base **PostgreSQL** accessible, locale ou distante.
- Un fichier `.env` renseigné, avec une configuration email fonctionnelle pour recevoir
  les codes OTP.

## 🚀 Installation

1. Copier `.env.example` vers `.env` et renseigner les variables obligatoires.
2. Installer les dépendances avec `npm install` (génère aussi le client Prisma).
3. Démarrer PostgreSQL : `config/docker-compose.yml` fournit une base locale exposée sur
   le port 5433, ou utiliser une base distante.
4. Appliquer les migrations avec `npm run db:migrate`.

Aucun script de seed n'est fourni : le premier compte se crée via l'inscription puis se
vérifie avec le code OTP reçu par email. Le rôle par défaut est `LIBRARIAN` ; le rôle
`ADMIN` s'attribue depuis Prisma Studio avec `npm run db:studio`.

## 🔧 Configuration

La configuration est validée par Joi au démarrage (`src/config/env.js`). La liste complète
figure dans `.env.example`.

| Variable                                               | Obligatoire | Défaut        | Rôle                                              |
| ------------------------------------------------------ | ----------- | ------------- | ------------------------------------------------- |
| `NODE_ENV`                                             | Non         | `development` | `development`, `production` ou `test`             |
| `PORT`                                                 | Non         | `3000`        | Port HTTP du serveur                              |
| `DATABASE_URL`                                         | Oui         | —             | Chaîne de connexion PostgreSQL                    |
| `JWT_ACCESS_SECRET`                                    | Oui         | —             | Secret des access tokens (32 caractères minimum)  |
| `JWT_REFRESH_SECRET`                                   | Oui         | —             | Secret des refresh tokens (32 caractères minimum) |
| `JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN`     | Non         | `15m` / `7d`  | Durée de vie des jetons                           |
| `SESSION_EXPIRES_IN`                                   | Non         | `12h`         | Durée de vie de la session persistée              |
| `EMAIL_PROVIDER`                                       | Non         | `smtp`        | `smtp` ou `brevo` (`fake` en test)                |
| `EMAIL_FROM`                                           | Oui         | —             | Adresse expéditrice des emails                    |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` | Si `smtp`   | —             | Configuration SMTP                                |
| `EMAIL_API_KEY`                                        | Si `brevo`  | —             | Clé API Brevo                                     |
| `RATE_LIMIT_WINDOW_MINUTES` / `RATE_LIMIT_AUTH_MAX`    | Non         | `15` / `10`   | Limitation des routes publiques                   |
| `ALLOWED_ORIGINS`, `FRONTEND_URL`                      | Non         | —             | Origines autorisées par CORS                      |

Les variables `OTP_*`, `ARGON2_*`, `REFRESH_COOKIE_NAME`, `BACKEND_URL` et autres options
sont documentées dans `.env.example`. Le fichier `.env` est ignoré par Git.

## 🚦 Démarrage

Lancer le serveur avec `npm run dev` en développement ou `npm start` en production. Il
écoute par défaut sur `http://localhost:3000` ; `GET /` renvoie « API is running » et les
routes métier sont montées sous `/api/v1`.

## 📜 Scripts disponibles

| Commande                                        | Description                                                 |
| ----------------------------------------------- | ----------------------------------------------------------- |
| `npm run dev` / `npm start`                     | Serveur en développement (watch) ou production              |
| `npm run build`                                 | Génère le client Prisma puis applique les migrations        |
| `npm run db:generate`                           | Génère le client Prisma                                     |
| `npm run db:migrate` / `npm run db:deploy`      | Crée une migration ou applique les migrations en attente    |
| `npm run db:push` / `npm run db:studio`         | Synchronise le schéma sans migration ou ouvre Prisma Studio |
| `npm test`                                      | Suite complète Jest (`unit` + `integration`)                |
| `npm run test:unit` / `npm run test:unit:watch` | Tests unitaires seuls, sans base ni réseau                  |
| `npm run test:integration`                      | Tests d'intégration HTTP et PostgreSQL                      |
| `npm run test:coverage` / `npm run test:ci`     | Couverture ou exécution CI                                  |
| `npm run test:watch`                            | Suite complète en mode watch                                |
| `npm run format` / `npm run format:check`       | Formate ou vérifie le formatage Prettier                    |

À l'installation, `postinstall` génère le client Prisma et `prepare` installe husky. Avant
chaque commit, lint-staged formate les fichiers modifiés avec Prettier.

## 🔌 API

- URL de base locale : `http://localhost:3000`, préfixe `/api/v1`.
- Échanges JSON ; routes protégées avec `Authorization: Bearer <accessToken>`.
- Réponses de succès enveloppées avec `success`, `statusCode`, `message` et `data`.
- Erreurs normalisées ; détail dans `docs/errors/reference-erreurs.md`.

### 🔑 Authentification

| Méthode | Route                       | Accès           | Description                                    |
| ------- | --------------------------- | --------------- | ---------------------------------------------- |
| `POST`  | `/api/v1/auth/register`     | Public, limité  | Inscrire un utilisateur et envoyer un code OTP |
| `POST`  | `/api/v1/auth/verify-email` | Public, limité  | Vérifier l'adresse email                       |
| `POST`  | `/api/v1/auth/resend-otp`   | Public, limité  | Renvoyer un code de vérification               |
| `POST`  | `/api/v1/auth/login`        | Public, limité  | Se connecter et ouvrir une session             |
| `GET`   | `/api/v1/auth/me`           | Authentifié     | Consulter le profil courant                    |
| `POST`  | `/api/v1/auth/refresh`      | Cookie refresh  | Obtenir un nouvel access token                 |
| `POST`  | `/api/v1/auth/logout`       | Jeton ou cookie | Révoquer la session courante                   |

### 📚 Catalogue des livres

Toutes les routes exigent une session active et le rôle `ADMIN` ou `LIBRARIAN`.

| Méthode  | Route               | Description                              |
| -------- | ------------------- | ---------------------------------------- |
| `GET`    | `/api/v1/books`     | Lister, rechercher et paginer les livres |
| `GET`    | `/api/v1/books/:id` | Consulter le détail d'un livre           |
| `POST`   | `/api/v1/books`     | Créer un livre                           |
| `PATCH`  | `/api/v1/books/:id` | Mettre à jour partiellement un livre     |
| `DELETE` | `/api/v1/books/:id` | Supprimer un livre sans prêt associé     |

`GET /` est la sonde publique de disponibilité du serveur.

## 🔒 Sécurité

- Mots de passe et codes OTP hachés avec argon2.
- Secrets JWT distincts pour les access et refresh tokens.
- Sessions persistées avec hash SHA-256 de l'identifiant de session.
- Refresh token en cookie `httpOnly`, `Secure` en production et limité au chemin auth.
- Vérification de la version des jetons et de l'état de la session à chaque requête.
- Rate limiting, Helmet, CORS en liste blanche et validation Joi systématique.

## 🧪 Tests

Les tests unitaires (`npm run test:unit`) mockent les dépendances et ne nécessitent ni base
ni réseau. Les tests d'intégration (`npm run test:integration`) utilisent Supertest et une
vraie base PostgreSQL configurée via `.env.test` (calqué sur `.env.test.example`, ignoré
par Git) avec le provider email `fake`.

Lancer la suite complète avec `npm test` et la couverture avec `npm run test:coverage`.
Le seuil global est de **70 %** ; le rapport HTML est généré dans
`coverage/lcov-report/index.html`. L'organisation détaillée est dans `tests/README.md`.

## 📚 Documentation

| Document                                              | Contenu                                |
| ----------------------------------------------------- | -------------------------------------- |
| `docs/README.md`                                      | Index de la documentation              |
| `docs/architecture/architecture-projet.md`            | Architecture en couches et dépendances |
| `docs/api/README.md`                                  | Documentation API par domaine          |
| `docs/api/auth/README.md`, `docs/api/books/README.md` | Documentation des domaines             |
| `docs/errors/reference-erreurs.md`                    | Enveloppe et codes d'erreur            |
| `docs/specifications/README.md`                       | Périmètre fonctionnel cible du MVP     |
| `CHANGELOG.md`                                        | Historique des versions                |

## 🤝 Workflow de contribution

Le projet suit un Gitflow simplifié avec `main`, `staging` et `develop`. Toute tâche part
d'une branche dédiée depuis `develop`, puis est intégrée par étapes (`develop` →
`staging` → `main`) après confirmation.

1. Une branche et une issue par tâche, avec un commit atomique par changement
   (`type(scope): description`, `Refs #<numéro>`, sans mention de co-auteur).
2. `npm run format:check` et les tests avant chaque commit.
3. Intégration locale avec rebase puis push ; aucun commit direct sur les branches
   permanentes.
4. Documentation mise à jour avec le code ; détail dans
   `docs/internal/ai-update-protocol.md`.

## 🗺 État actuel et pistes d'amélioration

Les domaines **auth** (7 endpoints) et **books** (5 endpoints) sont implémentés, testés
et documentés. Les domaines `members` et `loans` disposent de leur schéma Prisma et de
leurs spécifications.

Pistes : implémenter `members` puis `loans`, compléter les tests d'intégration, ajouter
une intégration continue, enrichir la documentation API et prévoir la purge des sessions
et codes OTP expirés.

## 📄 Licence

Projet distribué sous licence **MIT**. Voir le fichier `LICENSE`.
