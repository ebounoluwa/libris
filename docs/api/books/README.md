# 📚 Documentation — Domaine Books

Catalogue des livres de la bibliothèque (modèle `Book`) : liste paginée et
recherchable, détail, création, mise à jour partielle et suppression.

---

## 📚 Table des Matières

### **Guides**

- 🚀 [**GUIDE.md**](./GUIDE.md) - Démarrage, exemples curl, tests
- 📐 [**architecture-projet.md**](../../architecture/architecture-projet.md) - Architecture en couches
- 📝 [**CHANGELOG.md**](../../../CHANGELOG.md) - Historique global des versions

### **API**

- 📚 [**01-catalogue.md**](./01-catalogue.md) - Liste paginée, détail, création, mise à jour partielle et suppression (5 endpoints)
- 📚 [**99-annexes.md**](./99-annexes.md) - Erreurs propres au domaine

### **Référence**

- 📐 [**Conventions**](../../api/conventions.md) - Base URL, headers, formats
- ⚠️ [**Erreurs partagées**](../../errors/reference-erreurs.md) - Enveloppe et codes communs

---

## 🎯 Vue d'ensemble

- **Modèle** : `Book` — `id` (UUID), `title`, `author`, `isbn` (`@unique`),
  `copiesTotal`, `copiesAvailable`, `createdAt`, `updatedAt`.
- **Endpoints implémentés** : `GET /api/v1/books`, `GET /api/v1/books/:id`,
  `POST /api/v1/books`, `PATCH /api/v1/books/:id`, `DELETE /api/v1/books/:id`.
- **Accès** : toutes les routes exigent
  `authenticate` → `verifyUserExists` → `verifySession` → `authorize("ADMIN", "LIBRARIAN")`.
  Sans jeton ou session valides → `401` ; rôle non autorisé → `403 FORBIDDEN`.
- **ISBN** : normalisé avant validation et stockage (`trim`, suppression des espaces et
  tirets, majuscules), format ISBN-10 ou ISBN-13, unique dans le catalogue.
- **Exemplaires** : `1 <= copiesTotal <= 1000`, `0 <= copiesAvailable <= copiesTotal` ;
  à la création `copiesAvailable = copiesTotal` ; modifier `copiesTotal` conserve les
  exemplaires prêtés et recalcule `copiesAvailable`.
- **Suppression** : refusée dès qu'au moins un prêt (actif ou historique) référence le
  livre (`BOOK_HAS_LOANS`).

---

## 📊 Statistiques

- **Endpoints :** 5
- **Codes d'erreur du domaine :** 4

---

## 🔗 Liens Utiles

- [Index global](../../README.md)
- [Guide du domaine](./GUIDE.md)
- [Documentation des endpoints](./01-catalogue.md)
- [Annexes du domaine](./99-annexes.md)
- [Conventions](../../api/conventions.md)
- [Erreurs partagées](../../errors/reference-erreurs.md)

---

**Dernière mise à jour** : 23 décembre 2026
