# 🔐 Documentation — Domaine Auth

Inscription, vérification d'email, sessions JWT et seed administrateur pour le personnel
de la bibliothèque (modèle `User`).

---

## 📚 Table des Matières

### **Guides**

- 🚀 [**GUIDE.md**](./GUIDE.md) - Démarrage, exemples curl, tests
- 📐 [**architecture-projet.md**](../../architecture/architecture-projet.md) - Architecture en couches
- 📝 [**CHANGELOG.md**](../../../CHANGELOG.md) - Historique global des versions

### **API**

- 🔐 [**01-authentication.md**](./01-authentication.md) - Inscription, vérification d'email, connexion, profil, rafraîchissement et déconnexion (7 endpoints)
- 📚 [**99-annexes.md**](./99-annexes.md) - Erreurs propres au domaine

### **Référence**

- 📐 [**Conventions**](../../api/conventions.md) - Base URL, headers, formats
- ⚠️ [**Erreurs partagées**](../../errors/reference-erreurs.md) - Enveloppe et codes communs

---

## 🎯 Vue d'ensemble

- **Modèle** : `User` — personnel de la bibliothèque (`ADMIN`, `LIBRARIAN`).
- **Endpoints implémentés** : `POST /api/v1/auth/register`,
  `POST /api/v1/auth/verify-email`, `POST /api/v1/auth/resend-otp`, `POST /api/v1/auth/login`,
  `GET /api/v1/auth/me`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`.
- **Sécurité** : mot de passe haché avec **argon2**, projection publique sans `passwordHash`,
  rate limiting par IP sur les routes publiques (`429 TOO_MANY_REQUESTS`), access token
  Bearer à courte durée et refresh token dans un cookie `httpOnly`, `Secure` en production
  et limité au chemin `/api/v1/auth`.
- **Sessions** : `login` émet un access token et pose le refresh token en cookie ; `me`
  exige un access token valide ; `refresh` fait tourner la session ; `logout` incrémente
  `tokenVersion` et efface le cookie, ce qui invalide tous les jetons émis.
- **Vérification email** : un code OTP `EMAIL_VERIFICATION` est généré, haché et envoyé par
  email à l'inscription ; `verify-email` le valide et marque le compte vérifié ;
  `resend-otp` invalide les anciens codes et en renvoie un nouveau avec une réponse
  générique anti-énumération.
- **Seed** : `npm run db:seed` crée de façon idempotente le premier compte `ADMIN` vérifié
  à partir de `ADMIN_EMAIL`, `ADMIN_PASSWORD` et `ADMIN_NAME`.

---

## 📊 Statistiques

- **Endpoints :** 7

---

## 🔗 Liens Utiles

- [Index global](../../README.md)
- [Guide du domaine](./GUIDE.md)
- [Documentation des endpoints](./01-authentication.md)
- [Annexes du domaine](./99-annexes.md)
- [Conventions](../../api/conventions.md)
- [Erreurs partagées](../../errors/reference-erreurs.md)

---

**Dernière mise à jour** : 21 décembre 2026
