# 🧱 Layered Backend Architecture — API Bibliothèque

API REST de démonstration illustrant une **architecture backend en couches** (_n-tier_)
appliquée à la gestion d'une bibliothèque : catalogue de livres, membres et prêts.

Le projet sert de support pédagogique : chaque couche possède une responsabilité unique,
les dépendances suivent un sens strict et la persistance est isolée dans les
repositories. Il illustre une architecture en couches classique (_package-by-layer_ +
_Service Layer pattern_) et non une architecture Clean ou Hexagonale stricte.

## 🗂 Sommaire

- [Présentation](#-présentation)
- [Contexte](#-contexte)
- [Objectifs](#-objectifs)
- [Fonctionnalités](#-fonctionnalités)
- [Modèle métier](#-modèle-métier)
- [Stack technique](#-stack-technique)
- [Architecture](#-architecture)
- [Arborescence](#-arborescence)
- [Prérequis](#-prérequis)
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

**Layered Backend Architecture** est une API REST Node.js / Express construite autour
d'une séparation stricte des responsabilités. Elle applique les principes suivants :

- une route déclare uniquement un chemin, des middlewares et un contrôleur ;
- un contrôleur adapte la requête HTTP et délègue au service ;
- un service orchestre un cas d'usage sans contenir de logique métier ;
- les règles, helpers et builders portent le métier ;
- les repositories sont la seule couche autorisée à interroger Prisma ;
- les erreurs sont centralisées et normalisées avant d'être renvoyées au client.

Le domaine d'application choisi est une bibliothèque : authentification du personnel,
gestion d'un catalogue de livres et, à terme, gestion des membres et des prêts.

## 🌍 Contexte

Dans une application backend classique, les contrôleurs finissent souvent par concentrer
l'accès HTTP, la validation, les règles métier et les requêtes à la base de données.
Cette concentration rend le code difficile à tester, à faire évoluer et à expliquer.

Ce projet montre comment organiser une API Express autour de couches explicites, avec :

- une validation des entrées centralisée avec Joi ;
- une gestion cohérente des erreurs applicatives et des codes HTTP ;
- une persistance isolée derrière des repositories et des projections de lecture ;
- des tests unitaires rapides et des tests d'intégration sur une vraie base PostgreSQL ;
- une documentation technique alignée sur les fonctionnalités réellement implémentées.

L'objectif n'est pas de reproduire une architecture hexagonale complète, mais de fournir
un exemple lisible et maintenable d'architecture en couches pour un projet Node.js.

## 🎯 Objectifs

### ✅ Objectifs fonctionnels

- Permettre l'inscription d'un utilisateur et la vérification de son adresse email.
- Gérer une session utilisateur persistée avec access token et refresh token.
- Permettre la connexion, la consultation du profil courant, le rafraîchissement et la
  déconnexion.
- Protéger les routes sensibles par authentification, rôle et session active.
- Offrir un catalogue de livres : liste paginée et recherchable, détail, création,
  mise à jour partielle et suppression.
- Garantir la cohérence du catalogue : ISBN normalisé et unique, exemplaires cohérents,
  suppression bloquée si des prêts référencent le livre.
- Préparer les domaines futurs `members` et `loans` grâce au schéma Prisma et aux
  spécifications fonctionnelles déjà présents.

### 🛠 Objectifs techniques

- Séparer strictement les couches HTTP, métier, orchestration et accès aux données.
- Centraliser la validation des entrées avec Joi.
- Normaliser les erreurs et les réponses HTTP.
- Valider la configuration d'environnement au démarrage.
- Sécuriser les mots de passe avec argon2 et les échanges avec des JWT.
- Découpler l'envoi d'emails de son fournisseur (SMTP, Brevo, fake en test).
- Fournir une suite de tests unitaires et d'intégration fiable.
- Maintenir une documentation à jour et un formatage automatique du code.

## ✨ Fonctionnalités

### 🔐 Authentification et sessions

- Inscription d'un utilisateur avec validation de la complexité du mot de passe.
- Hachage des mots de passe et des codes OTP avec argon2.
- Génération et envoi d'un code OTP à l'inscription.
- Vérification de l'adresse email avec consommation du code.
- Renvoi d'un nouveau code avec réponse générique anti-énumération.
- Connexion par email et mot de passe avec création d'une session persistée.
- Access token JWT à courte durée et refresh token dans un cookie `httpOnly`.
- Consultation du profil courant, en vérifiant l'utilisateur, sa version de jetons et sa
  session active.
- Rafraîchissement de l'access token sans rotation du cookie ni prolongation de session.
- Déconnexion avec révocation ciblée de la session courante.
- Limitation du nombre de requêtes sur les routes publiques d'authentification.

### 📚 Catalogue des livres

- Liste paginée des livres avec recherche insensible à la casse sur le titre, l'auteur et
  l'ISBN.
- Filtre sur la disponibilité des exemplaires.
- Consultation du détail d'un livre.
- Création d'un livre avec ISBN normalisé et unique.
- Mise à jour partielle avec au moins un champ fourni.
- Gestion cohérente du nombre total d'exemplaires et du nombre d'exemplaires disponibles.
- Suppression refusée dès qu'un prêt actif ou historique référence le livre.
- Accès réservé aux rôles `ADMIN` et `LIBRARIAN`.

### 🧱 Socle transverse

- Configuration validée au démarrage avec Joi.
- Gestion centralisée des erreurs avec enveloppe de réponse commune.
- Validation des corps, paramètres et requêtes avec Joi.
- Sécurité HTTP : Helmet, CORS en liste blanche, cookies `httpOnly`.
- Fournisseur email interchangeable : SMTP, Brevo ou fake pour les tests.
- Formatage Prettier automatique avant chaque commit.
- Tests unitaires sans base ni réseau et tests d'intégration sur PostgreSQL.

### 🚧 Domaines à venir

- **Membres** : le modèle Prisma `Member` et les spécifications sont présents ; l'API
  n'est pas encore implémentée.
- **Prêts** : les modèles Prisma `Loan` et leurs relations sont présents ; les règles
  métier et les endpoints restent à développer.

## 🧩 Modèle métier

Le schéma Prisma définit les modèles suivants.

| Modèle        | Rôle                                        | Champs principaux                                                                       |
| ------------- | ------------------------------------------- | --------------------------------------------------------------------------------------- |
| `User`        | Compte du personnel de la bibliothèque      | `id`, `email`, `passwordHash`, `name`, `role`, `emailVerified`, `tokenVersion`          |
| `UserSession` | Session persistée liée à un utilisateur     | `id`, `sessionIdHash`, `userId`, `expiresAt`, `revokedAt`                               |
| `OtpCode`     | Code OTP haché pour la vérification d'email | `id`, `userId`, `codeHash`, `purpose`, `attempts`, `expiresAt`, `consumedAt`            |
| `Book`        | Livre du catalogue                          | `id`, `title`, `author`, `isbn`, `copiesTotal`, `copiesAvailable`                       |
| `Member`      | Membre emprunteur                           | `id`, `name`, `email`, `phone`, `status`                                                |
| `Loan`        | Prêt d'un livre à un membre                 | `id`, `bookId`, `memberId`, `status`, `borrowedAt`, `dueAt`, `returnedAt`, `fineAmount` |

Les énumérations principales sont `Role` (`ADMIN`, `LIBRARIAN`), `MemberStatus`
(`ACTIVE`, `SUSPENDED`), `LoanStatus` (`ACTIVE`, `RETURNED`, `OVERDUE`) et `OtpPurpose`
(`EMAIL_VERIFICATION`, `PASSWORD_RESET`).

## 🧰 Stack technique

| Technologie                        | Usage                                         |
| ---------------------------------- | --------------------------------------------- |
| Node.js 22+                        | Runtime JavaScript                            |
| Express 5                          | Serveur HTTP et routage                       |
| PostgreSQL                         | Base de données relationnelle                 |
| Prisma 7                           | Modélisation, migrations et accès aux données |
| Joi                                | Validation des entrées et de la configuration |
| JSON Web Token                     | Access token et refresh token                 |
| argon2                             | Hachage des mots de passe et des codes OTP    |
| Nodemailer / Brevo                 | Envoi d'emails transactionnels                |
| Helmet / CORS / express-rate-limit | Sécurité HTTP et limitation de débit          |
| Jest / Supertest                   | Tests unitaires et tests d'intégration        |
| Prettier / husky / lint-staged     | Formatage et qualité avant commit             |

## 🏗 Architecture

Le backend suit une **architecture en couches** avec un sens de dépendance strict allant
de la présentation vers les données : routes, middlewares, contrôleurs, services, puis
règles, helpers, builders et repositories. Les repositories sont les seuls à communiquer
avec Prisma.

### 📋 Responsabilités des couches

| Dossier             | Responsabilité                                                   |
| ------------------- | ---------------------------------------------------------------- |
| `src/routes/`       | Déclaration des endpoints et enchaînement des middlewares        |
| `src/middlewares/`  | Authentification, autorisation, validation, erreurs, limitations |
| `src/controllers/`  | Lecture de la requête, appel du service, écriture de la réponse  |
| `src/services/`     | Orchestration des cas d'usage et notifications                   |
| `src/rules/`        | Vérifications métier pures qui lèvent des erreurs typées         |
| `src/helpers/`      | Traitements métier réutilisables                                 |
| `src/builders/`     | Assemblage des payloads destinés à la persistance                |
| `src/views/`        | Projections de lecture utilisées par les repositories            |
| `src/repositories/` | Seule couche autorisée à interroger Prisma                       |
| `src/validators/`   | Schémas Joi de validation des entrées                            |
| `src/errors/`       | `AppError`, codes d'erreur et fabriques associées                |
| `src/integrations/` | Adaptateurs externes, notamment le mailer et les providers email |
| `src/constants/`    | Statuts HTTP et valeurs partagées                                |
| `src/config/`       | Validation de l'environnement et configuration applicative       |
| `src/utils/`        | Utilitaires techniques : dates, crypto, JWT, cookies, OTP        |

### 📌 Principes respectés

- Aucun contrôleur n'accède directement à Prisma.
- Aucun service ne manipule les objets `req` et `res`.
- Les règles métier restent indépendantes d'Express et de la base de données.
- Les repositories ne prennent pas de décisions métier.
- Chaque couche expose un barrel `index.js` comme point d'entrée unique.
- Les erreurs suivent une enveloppe et des codes communs.
- Les réponses de succès partagent une structure homogène.

### 🔄 Cycle d'une requête

Pour une création de livre, la requête traverse successivement les routes, les
middlewares d'authentification et d'autorisation, la validation Joi, le contrôleur, le
service, les règles et helpers métier, le builder, puis le repository et Prisma. Le
contrôleur renvoie enfin le statut HTTP et le JSON attendus.

## 📁 Arborescence

| Élément                                       | Contenu                                                         |
| --------------------------------------------- | --------------------------------------------------------------- |
| `src/app.js`                                  | Assemblage Express : sécurité, parsing, CORS, routes et erreurs |
| `scripts/server.js`                           | Point d'entrée HTTP et écoute du port                           |
| `lib/prisma.js`                               | Client Prisma partagé                                           |
| `prisma/schema.prisma`                        | Schéma de données et relations                                  |
| `prisma/migrations/`                          | Migrations SQL versionnées                                      |
| `src/config/`                                 | Chargement et validation de la configuration                    |
| `src/routes/`                                 | Routeur racine et routeurs de domaine                           |
| `src/controllers/`                            | Adaptateurs HTTP                                                |
| `src/services/`                               | Orchestration des cas d'usage et notifications                  |
| `src/repositories/`                           | Accès aux données via Prisma                                    |
| `src/validators/`                             | Schémas Joi                                                     |
| `src/views/`                                  | Projections de lecture                                          |
| `src/helpers/`, `src/rules/`, `src/builders/` | Logique métier et assemblage                                    |
| `src/integrations/`                           | Intégrations externes et templates email                        |
| `src/errors/`                                 | Erreurs applicatives et codes                                   |
| `src/utils/`                                  | Utilitaires techniques                                          |
| `tests/`                                      | Tests unitaires, intégration, fixtures, fakes et helpers        |
| `docs/`                                       | Documentation technique et fonctionnelle                        |
| `config/`                                     | Docker Compose, Prettier et configuration Prisma                |

## 📦 Prérequis

- **Node.js 22 ou supérieur** et npm.
- Une instance **PostgreSQL** accessible, locale ou distante.
- Les variables d'environnement obligatoires renseignées : connexion base, secrets JWT
  et configuration email.
- Une configuration email fonctionnelle pour recevoir les codes OTP lors de
  l'inscription.

## 🚀 Installation

Depuis la racine du dépôt :

1. Copier le modèle de configuration `.env.example` vers `.env`.
2. Renseigner les variables obligatoires, notamment `DATABASE_URL`,
   `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `EMAIL_FROM` et la configuration du
   fournisseur email.
3. Installer les dépendances avec `npm install`. Cette étape génère aussi le client Prisma.
4. Démarrer PostgreSQL. En local, le fichier `config/docker-compose.yml` fournit une base
   PostgreSQL 16 exposée sur le port 5433. Une base distante peut être utilisée à la
   place.
5. Appliquer les migrations avec `npm run db:migrate`.

Aucun script de seed n'est fourni : le premier compte se crée via l'endpoint
d'inscription, puis se vérifie avec le code OTP reçu par email. Le compte créé a le rôle
`LIBRARIAN` par défaut ; le rôle `ADMIN` peut être attribué depuis Prisma Studio avec
`npm run db:studio`.

## 🔧 Configuration

La configuration est chargée et validée par Joi au démarrage. Une variable obligatoire
absente ou invalide empêche le serveur de démarrer.

| Variable                                               | Obligatoire | Valeur par défaut  | Description                                                    |
| ------------------------------------------------------ | ----------- | ------------------ | -------------------------------------------------------------- |
| `NODE_ENV`                                             | Non         | `development`      | `development`, `production` ou `test`                          |
| `PORT`                                                 | Non         | `3000`             | Port HTTP du serveur                                           |
| `DATABASE_URL`                                         | Oui         | —                  | Chaîne de connexion PostgreSQL                                 |
| `JWT_ACCESS_SECRET`                                    | Oui         | —                  | Secret de signature des access tokens (32 caractères minimum)  |
| `JWT_REFRESH_SECRET`                                   | Oui         | —                  | Secret de signature des refresh tokens (32 caractères minimum) |
| `JWT_ACCESS_EXPIRES_IN`                                | Non         | `15m`              | Durée de vie de l'access token                                 |
| `JWT_REFRESH_EXPIRES_IN`                               | Non         | `7d`               | Durée de vie du refresh token                                  |
| `SESSION_EXPIRES_IN`                                   | Non         | `12h`              | Durée de vie de la session persistée                           |
| `REFRESH_COOKIE_NAME`                                  | Non         | `refreshToken`     | Nom du cookie `httpOnly` du refresh token                      |
| `EMAIL_PROVIDER`                                       | Non         | `smtp`             | `smtp` ou `brevo` (`fake` autorisé en test)                    |
| `EMAIL_FROM`                                           | Oui         | —                  | Adresse expéditrice des emails                                 |
| `EMAIL_SENDER_NAME`                                    | Non         | `API Bibliothèque` | Nom affiché de l'expéditeur                                    |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS` | Si `smtp`   | —                  | Paramètres du serveur SMTP                                     |
| `EMAIL_API_KEY`                                        | Si `brevo`  | —                  | Clé API Brevo                                                  |
| `ALLOWED_ORIGINS`                                      | Non         | —                  | Origines CORS autorisées, séparées par des virgules            |
| `FRONTEND_URL`                                         | Non         | —                  | Origine frontend ajoutée à la liste CORS                       |
| `BACKEND_URL`                                          | Non         | —                  | URL publique du backend                                        |
| `OTP_CODE_LENGTH`                                      | Non         | `6`                | Longueur du code de vérification                               |
| `OTP_MAX_ATTEMPTS`                                     | Non         | `5`                | Nombre maximal de tentatives par code                          |
| `OTP_TTL_MINUTES`                                      | Non         | `10`               | Durée de validité du code en minutes                           |
| `RATE_LIMIT_WINDOW_MINUTES`                            | Non         | `15`               | Fenêtre de limitation des routes publiques                     |
| `RATE_LIMIT_AUTH_MAX`                                  | Non         | `10`               | Requêtes maximales par fenêtre et par IP                       |
| `ARGON2_MEMORY_COST`                                   | Non         | `65536`            | Mémoire argon2                                                 |
| `ARGON2_TIME_COST`                                     | Non         | `3`                | Nombre d'itérations argon2                                     |
| `ARGON2_PARALLELISM`                                   | Non         | `4`                | Parallélisme argon2                                            |
| `ARGON2_HASH_LENGTH`                                   | Non         | `32`               | Longueur du hash argon2                                        |

Le fichier `.env` est ignoré par Git. Ne jamais versionner de secret.

## 🚦 Démarrage

Le serveur se lance avec `npm run dev` en développement, avec rechargement automatique,
ou avec `npm start` en production. Il écoute par défaut sur `http://localhost:3000`.

Le point de contrôle `GET /` renvoie « API is running ». Toutes les routes métier sont
montées sous le préfixe `/api/v1`. Les exemples de requêtes et les parcours complets sont
disponibles dans les guides des domaines `auth` et `books`.

## 📜 Scripts disponibles

| Commande                   | Description                                          |
| -------------------------- | ---------------------------------------------------- |
| `npm run dev`              | Lance le serveur avec rechargement automatique       |
| `npm start`                | Lance le serveur en production                       |
| `npm run build`            | Génère le client Prisma puis applique les migrations |
| `npm run db:generate`      | Génère le client Prisma                              |
| `npm run db:migrate`       | Crée et applique les migrations en développement     |
| `npm run db:deploy`        | Applique les migrations en attente                   |
| `npm run db:push`          | Synchronise le schéma sans créer de migration        |
| `npm run db:studio`        | Ouvre Prisma Studio                                  |
| `npm test`                 | Lance la suite complète Jest en série                |
| `npm run test:unit`        | Lance les tests unitaires sans base ni réseau        |
| `npm run test:unit:watch`  | Lance les tests unitaires en mode watch              |
| `npm run test:integration` | Lance les tests d'intégration HTTP et base           |
| `npm run test:watch`       | Lance la suite complète en mode watch                |
| `npm run test:coverage`    | Génère le rapport de couverture                      |
| `npm run test:ci`          | Lance la suite complète avec couverture en mode CI   |
| `npm run format`           | Formate le dépôt avec Prettier                       |
| `npm run format:check`     | Vérifie le formatage sans modifier les fichiers      |

À l'installation, le hook `postinstall` génère le client Prisma et le hook `prepare`
installe husky. Avant chaque commit, lint-staged formate les fichiers modifiés avec
Prettier.

## 🔌 API

### 📏 Convention générale

- URL de base locale : `http://localhost:3000`.
- Préfixe versionné : `/api/v1`.
- Format des échanges : JSON.
- Routes protégées : en-tête `Authorization: Bearer <accessToken>`.
- Réponses de succès : enveloppe commune avec `success`, `statusCode`, `message` et
  `data`.
- Erreurs : enveloppe commune et codes d'erreur documentés dans la référence des erreurs.

### 🔑 Authentification

| Méthode | Route                       | Accès           | Description                                    |
| ------- | --------------------------- | --------------- | ---------------------------------------------- |
| `POST`  | `/api/v1/auth/register`     | Public, limité  | Inscrire un utilisateur et envoyer un code OTP |
| `POST`  | `/api/v1/auth/verify-email` | Public, limité  | Vérifier l'adresse email avec le code OTP      |
| `POST`  | `/api/v1/auth/resend-otp`   | Public, limité  | Renvoyer un code de vérification               |
| `POST`  | `/api/v1/auth/login`        | Public, limité  | Se connecter et ouvrir une session             |
| `GET`   | `/api/v1/auth/me`           | Authentifié     | Consulter le profil courant                    |
| `POST`  | `/api/v1/auth/refresh`      | Cookie refresh  | Obtenir un nouvel access token                 |
| `POST`  | `/api/v1/auth/logout`       | Jeton ou cookie | Révoquer la session courante                   |

### 📚 Catalogue des livres

Toutes les routes exigent une session active et l'un des rôles `ADMIN` ou `LIBRARIAN`.

| Méthode  | Route               | Accès       | Description                              |
| -------- | ------------------- | ----------- | ---------------------------------------- |
| `GET`    | `/api/v1/books`     | Authentifié | Lister, rechercher et paginer les livres |
| `GET`    | `/api/v1/books/:id` | Authentifié | Consulter le détail d'un livre           |
| `POST`   | `/api/v1/books`     | Authentifié | Créer un livre                           |
| `PATCH`  | `/api/v1/books/:id` | Authentifié | Mettre à jour partiellement un livre     |
| `DELETE` | `/api/v1/books/:id` | Authentifié | Supprimer un livre sans prêt associé     |

### 🩺 Système

| Méthode | Route | Accès  | Description                       |
| ------- | ----- | ------ | --------------------------------- |
| `GET`   | `/`   | Public | Sonde de disponibilité du serveur |

## 🔒 Sécurité

- Mots de passe et codes OTP hachés avec argon2.
- Secrets JWT distincts pour les access tokens et les refresh tokens.
- Sessions persistées dont seul le hash SHA-256 de l'identifiant est stocké.
- Refresh token transmis dans un cookie `httpOnly`, limité au chemin d'authentification
  et marqué `Secure` en production.
- Vérification de la version des jetons et de l'état de la session sur les routes
  protégées.
- Révocation ciblée de la session courante à la déconnexion.
- Rate limiting par IP sur les routes publiques d'authentification.
- Helmet et CORS en liste blanche.
- Validation systématique des entrées avec Joi.
- Configuration sensible lue depuis `.env`, ignoré par Git.

## 🧪 Tests

La suite est organisée en deux projets Jest :

- **Tests unitaires** : logique isolée avec dépendances mockées, sans base de données ni
  réseau.
- **Tests d'intégration** : routes HTTP réelles via Supertest et repositories Prisma
  contre une base PostgreSQL réelle.

Les tests unitaires se lancent avec `npm run test:unit` sans configuration
supplémentaire. Les tests d'intégration utilisent un fichier `.env.test`, calqué sur
`.env.test.example` et ignoré par Git ; le provider email `fake` y capture les emails
sans envoi réel.

La suite complète se lance avec `npm test` et le rapport de couverture avec
`npm run test:coverage`. Le seuil global est fixé à **70 %** sur les statements, les
branches, les fonctions et les lignes. Le rapport HTML est généré dans
`coverage/lcov-report/index.html`. L'organisation détaillée figure dans
`tests/README.md`.

## 📚 Documentation

| Document                                   | Contenu                                               |
| ------------------------------------------ | ----------------------------------------------------- |
| `docs/README.md`                           | Index de la documentation technique et fonctionnelle  |
| `docs/architecture/architecture-projet.md` | Architecture en couches, frontières et dépendances    |
| `docs/api/README.md`                       | Documentation API organisée par domaine               |
| `docs/api/auth/README.md`                  | Domaine d'authentification et sessions persistées     |
| `docs/api/books/README.md`                 | Domaine du catalogue des livres                       |
| `docs/api/conventions.md`                  | Base URL, en-têtes, formats et codes HTTP             |
| `docs/errors/reference-erreurs.md`         | Enveloppe et codes d'erreur partagés                  |
| `docs/specifications/README.md`            | Périmètre fonctionnel cible du MVP                    |
| `docs/internal/ai-update-protocol.md`      | Workflow Git, conventions et processus de mise à jour |
| `CHANGELOG.md`                             | Historique des versions et des évolutions             |

## 🤝 Workflow de contribution

Le projet suit un Gitflow simplifié autour des branches permanentes `main`, `staging` et
`develop`. Toute tâche part d'une branche dédiée créée depuis `develop`, puis est
intégrée par étapes : `develop`, `staging`, puis `main`.

Règles principales :

1. Aucune modification directe sur `main`, `staging` ou `develop`.
2. Une branche et une issue par tâche.
3. Des commits atomiques avec un message conventionnel de type `type(scope): description`
   et une référence `Refs #<numéro>`.
4. Pas de mention de co-auteur dans les messages de commit.
5. Vérification du formatage avec `npm run format:check` et des tests avant commit.
6. Intégration locale et push après confirmation explicite.
7. Documentation mise à jour en même temps que le code.

Le détail du processus est décrit dans `docs/internal/ai-update-protocol.md`.

## 🗺 État actuel et pistes d'amélioration

Sont actuellement implémentés et documentés :

- le socle transversal : configuration, erreurs, validation, sécurité, email et tests ;
- le domaine `auth` complet avec ses 7 endpoints et ses sessions persistées ;
- le domaine `books` complet avec ses 5 endpoints et ses règles métier.

Pistes envisagées :

- implémenter les domaines `members` puis `loans` ;
- ajouter les migrations et règles métier liées aux emprunts et aux amendes ;
- compléter les tests d'intégration des nouveaux domaines ;
- ajouter une intégration continue pour exécuter tests et formatage ;
- enrichir la documentation API d'exemples et, à terme, d'une spécification OpenAPI ;
- prévoir une purge des sessions et des codes OTP expirés.

## 📄 Licence

Ce projet est distribué sous licence **MIT**. Voir le fichier `LICENSE` pour le détail.
