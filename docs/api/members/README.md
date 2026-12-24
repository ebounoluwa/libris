# 👥 Documentation — Domaine Members

Gestion des membres de la bibliothèque (modèle `Member`) : liste paginée et
recherchable, détail, création, mise à jour partielle, changement de statut et
suppression.

---

## 📚 Table des Matières

### **Guides**

- 🚀 [**GUIDE.md**](./GUIDE.md) - Démarrage, exemples curl, tests
- 📐 [**architecture-projet.md**](../../architecture/architecture-projet.md) - Architecture en couches
- 📝 [**CHANGELOG.md**](../../../CHANGELOG.md) - Historique global des versions

### **API**

- 👥 [**01-membres.md**](./01-membres.md) - Liste paginée, détail, création, mise à jour partielle, changement de statut et suppression (6 endpoints)
- 📚 [**99-annexes.md**](./99-annexes.md) - Erreurs propres au domaine

### **Référence**

- 📐 [**Conventions**](../../api/conventions.md) - Base URL, headers, formats
- ⚠️ [**Erreurs partagées**](../../errors/reference-erreurs.md) - Enveloppe et codes communs

---

## 🎯 Vue d'ensemble

- **Modèle** : `Member` — `id` (UUID), `name`, `email` (`@unique`), `phone`
  (optionnel), `status` (`ACTIVE` ou `SUSPENDED`), `createdAt`, `updatedAt`.
- **Endpoints implémentés** : `GET /api/v1/members`, `GET /api/v1/members/:id`,
  `POST /api/v1/members`, `PATCH /api/v1/members/:id`,
  `PATCH /api/v1/members/:id/status`, `DELETE /api/v1/members/:id`.
- **Accès** : toutes les routes exigent
  `authenticate` → `verifyUserExists` → `verifySession` → `authorize("ADMIN", "LIBRARIAN")`.
  Sans jeton ou session valides → `401` ; rôle non autorisé → `403 FORBIDDEN`.
- **Email** : normalisé avant validation et stockage (`trim` + minuscule), unique dans
  le répertoire des membres.
- **Statut** : un membre est créé `ACTIVE` ; il peut être suspendu ou réactivé via un
  endpoint dédié.
- **Suppression** : refusée dès qu'au moins un prêt (actif ou historique) référence le
  membre (`MEMBER_HAS_LOANS`).

> La route `GET /api/v1/members/:id/loans` (historique des prêts d'un membre) appartient
> au domaine Loans : voir [la documentation des prêts](../loans/01-prets.md#15-historique-des-prêts-dun-membre).

---

## 📊 Statistiques

- **Endpoints :** 6
- **Codes d'erreur du domaine :** 4

---

## 🔗 Liens Utiles

- [Index global](../../README.md)
- [Guide du domaine](./GUIDE.md)
- [Documentation des endpoints](./01-membres.md)
- [Annexes du domaine](./99-annexes.md)
- [Conventions](../../api/conventions.md)
- [Erreurs partagées](../../errors/reference-erreurs.md)

---

**Dernière mise à jour** : 24 décembre 2026
