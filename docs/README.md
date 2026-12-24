<!--
  [PROTOCOLE IA]
  Avant de documenter une nouvelle route ou de modifier l'API, lire
  `docs/internal/ai-update-protocol.md` et cocher la liste des fichiers à mettre à jour.
-->

# 📚 Documentation — API Bibliothèque

Documentation complète de l'API de gestion de prêts de bibliothèque
(Node.js / Express, architecture en couches).

---

## 📚 Table des Matières

### **Architecture & Domaines**

- 📐 [**architecture-projet.md**](./architecture/architecture-projet.md) - Architecture en couches (dépendances, barrels, conventions)
- 🔐 [**auth/**](./api/auth/README.md) - Domaine d'authentification et sessions persistées
- 📚 [**books/**](./api/books/README.md) - Domaine du catalogue des livres
- 👥 [**members/**](./api/members/README.md) - Domaine des membres emprunteurs
- 🔄 [**loans/**](./api/loans/README.md) - Domaine des prêts, retours, amendes et historique
- 📝 [**CHANGELOG.md**](../CHANGELOG.md) - Historique des versions

### **Spécifications MVP**

- 📋 [**specifications/**](./specifications/README.md) - Périmètre fonctionnel cible du MVP par fonctionnalité (auth, livres, membres, prêts, transverse)

### **API**

- 🌐 [**README.md**](./api/README.md) - Documentation API organisée par domaine (`api/<domaine>/`)
- 📐 [**conventions.md**](./api/conventions.md) - Base URL, headers, formats, codes HTTP

### **Erreurs**

- ⚠️ [**Guide de gestion des erreurs**](./errors/guide-gestion-erreurs-centralisee.md) - Guide générique : `AppError`, codes, normalisation, réponse HTTP
- 🛠️ [**Implémentation (projet)**](./errors/implementation-erreurs-layered-backend.md) - Codes, fabriques et middlewares dans le dépôt
- ⚠️ [**reference-erreurs.md**](./errors/reference-erreurs.md) - Contrat exposé au client : enveloppe et codes d'erreur partagés

### **Tooling**

- 🎨 [**Guide Prettier**](./tooling/guide-integration-prettier.md) - Guide générique : configuration, scripts, hook pre-commit
- 🛠️ [**Implémentation (projet)**](./tooling/implementation-prettier-layered-backend.md) - Configuration `.prettierrc`, husky et lint-staged

### **Validation**

- ✅ [**Guide de validation**](./validation/guide-validation.md) - Guide générique de validation avec Joi
- 🛠️ [**Implémentation (projet)**](./validation/validation-donnees.md) - Schémas Joi, routes et tests spécifiques

### **Email**

- ✉️ [**Guide d'intégration email**](./email/guide-integration-email.md) - Guide générique (architecture SRP, indépendance fournisseur)
- 🛠️ [**Implémentation (projet)**](./email/implementation-email-layered-backend.md) - Configuration `EMAIL_*`, providers SMTP/Brevo, mailer, templates et notifier

### **Tests**

- 🧪 [**Guide d'intégration Jest**](./testing/guide-integration-jest.md) - Guide générique : architecture des tests, configuration Jest, environnements, scripts et CI
- 🛠️ [**Implémentation (projet)**](./testing/implementation-jest-layered-backend.md) - Projets `unit`/`integration`, setups, fake provider et couverture

### **Processus**

- 🤖 [**Protocole IA**](./internal/ai-update-protocol.md) - Workflow Git, intégration et release, conventions de commits, règles du changelog et checklists

---

## 🎯 Vue d'ensemble

API de gestion de prêts de bibliothèque.

- **🌐 Base URL** : `http://localhost:3000`
- **📦 Préfixe API** : `/api/v1`
- **❤️ Health check** : `GET /` → `API is running`
- **👥 Utilisateurs** : personnel de la bibliothèque (`ADMIN`, `LIBRARIAN`)

---

## 📊 Statistiques

- **Total endpoints :** 23
- **Domaines :** 4 (`auth`, `books`, `members`, `loans`)
- **Dossiers transverses :** 9 (`api`, `architecture`, `email`, `errors`, `internal`, `specifications`, `testing`, `tooling`, `validation`)

---

## 🔗 Liens Utiles

- [Documentation Auth](./api/auth/README.md)
- [Documentation Books](./api/books/README.md)
- [Documentation Members](./api/members/README.md)
- [Documentation Loans](./api/loans/README.md)
- [Spécifications MVP](./specifications/README.md)
- [API par domaine](./api/README.md)
- [Architecture](./architecture/architecture-projet.md)
- [Conventions](./api/conventions.md)
- [Erreurs partagées](./errors/reference-erreurs.md)
- [Gestion des erreurs](./errors/guide-gestion-erreurs-centralisee.md)
- [Validation des données](./validation/validation-donnees.md)
- [Tests Jest](./testing/guide-integration-jest.md) et leur
  [implémentation dans le projet](./testing/implementation-jest-layered-backend.md)
- [Protocole IA](./internal/ai-update-protocol.md)
- [Changelog](../CHANGELOG.md)

---

**Dernière mise à jour** : 24 décembre 2026
