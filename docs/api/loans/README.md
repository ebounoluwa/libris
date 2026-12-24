# 🔄 Documentation — Domaine Loans

Gestion des prêts de la bibliothèque (modèle `Loan`) : emprunt, retour avec
calcul d'amende, liste paginée et filtrable, détail, historique par membre et
bascule automatique des prêts échus en `OVERDUE`.

---

## 📚 Table des Matières

### **Guides**

- 🚀 [**GUIDE.md**](./GUIDE.md) - Démarrage, exemples curl, script et tests
- 📐 [**architecture-projet.md**](../../architecture/architecture-projet.md) - Architecture en couches
- 📝 [**CHANGELOG.md**](../../../CHANGELOG.md) - Historique global des versions

### **API**

- 🔄 [**01-prets.md**](./01-prets.md) - Emprunt, retour, liste, détail et historique d'un membre (5 endpoints)
- 📚 [**99-annexes.md**](./99-annexes.md) - Erreurs propres au domaine

### **Référence**

- 📐 [**Conventions**](../../api/conventions.md) - Base URL, headers, formats
- ⚠️ [**Erreurs partagées**](../../errors/reference-erreurs.md) - Enveloppe et codes communs

---

## 🎯 Vue d'ensemble

- **Modèle** : `Loan` — `id` (UUID), `bookId`, `memberId`, `status` (`ACTIVE`,
  `RETURNED` ou `OVERDUE`), `borrowedAt`, `dueAt`, `returnedAt` (optionnel),
  `fineAmount` (décimal à 2 décimales), `createdAt`, `updatedAt`.
- **Endpoints implémentés** : `POST /api/v1/loans`, `POST /api/v1/loans/:id/return`,
  `GET /api/v1/loans`, `GET /api/v1/loans/:id` et
  `GET /api/v1/members/:id/loans`.
- **Accès** : toutes les routes exigent
  `authenticate` → `verifyUserExists` → `verifySession` → `authorize("ADMIN", "LIBRARIAN")`
  via `staffAccess`. Sans jeton ou session valides → `401` ; rôle non autorisé →
  `403 FORBIDDEN`.
- **Configuration** : `LOAN_DURATION_DAYS` (`14`), `LOAN_MAX_ACTIVE_PER_MEMBER` (`3`) et
  `FINE_PER_DAY` (`0.50`) dans `src/config/env.js`.
- **Règles métier** : membre existant et `ACTIVE`, livre existant et disponible, pas de
  prêt `ACTIVE`/`OVERDUE` en doublon pour le même couple membre/livre, quota de prêts
  actifs respecté ; stock décrémenté et retour enregistré dans des transactions Prisma.
- **Amendes** : calculées au retour à partir de `dueAt`, chaque jour de retard entamé
  étant dû (`ceil((now - dueAt) / 24 h) × FINE_PER_DAY`), arrondies à 2 décimales et
  renvoyées en chaîne (`"1.50"`).
- **Retards** : `npm run loans:mark-overdue` bascule les prêts `ACTIVE` dont `dueAt` est
  dépassé en `OVERDUE` ; le statut `OVERDUE` reste retournable et compte dans le quota
  et la détection des doublons.

---

## 📊 Statistiques

- **Endpoints :** 5
- **Codes d'erreur du domaine :** 5

---

## 🔗 Liens Utiles

- [Index global](../../README.md)
- [Guide du domaine](./GUIDE.md)
- [Documentation des endpoints](./01-prets.md)
- [Annexes du domaine](./99-annexes.md)
- [Conventions](../../api/conventions.md)
- [Erreurs partagées](../../errors/reference-erreurs.md)

---

**Dernière mise à jour** : 24 décembre 2026
