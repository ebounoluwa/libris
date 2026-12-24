# 🔐 Documentation — Domaine Auth

Inscription, vérification d'email et sessions persistées pour le personnel de la
bibliothèque (modèles `User` et `UserSession`).

---

## 📚 Table des Matières

### **Guides**

- 🚀 [**GUIDE.md**](./GUIDE.md) - Démarrage, exemples curl, tests
- 📐 [**architecture-projet.md**](../../architecture/architecture-projet.md) - Architecture en couches
- 📝 [**CHANGELOG.md**](../../../CHANGELOG.md) - Historique global des versions

### **API**

- 🔐 [**01-authentication.md**](./01-authentication.md) - Inscription, vérification d'email, connexion, profil, rafraîchissement, déconnexion, changement de mot de passe et évolutions futures (8 endpoints)
- 📚 [**99-annexes.md**](./99-annexes.md) - Erreurs propres au domaine

### **Référence**

- 📐 [**Conventions**](../../api/conventions.md) - Base URL, headers, formats
- ⚠️ [**Erreurs partagées**](../../errors/reference-erreurs.md) - Enveloppe et codes communs

---

## 🎯 Vue d'ensemble

- **Modèles** : `User` — personnel de la bibliothèque (`ADMIN`, `LIBRARIAN`) ; `UserSession` — sessions persistées (hash SHA-256 du `sessionId`, expiration, révocation).
- **Endpoints implémentés** : `POST /api/v1/auth/register`,
  `POST /api/v1/auth/verify-email`, `POST /api/v1/auth/resend-otp`, `POST /api/v1/auth/login`,
  `GET /api/v1/auth/me`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`,
  `POST /api/v1/auth/change-password`.
- **Sécurité** : mot de passe haché avec **argon2**, projection publique sans `passwordHash`,
  rate limiting par IP sur les routes d'authentification (`429 TOO_MANY_REQUESTS`), access
  token Bearer à courte durée et refresh token dans un cookie `httpOnly`, `Secure` en
  production et limité au chemin `/api/v1/auth`.
- **Sessions** : `login` crée une session `UserSession` (durée `SESSION_EXPIRES_IN`,
  défaut `12h`), émet un access token et pose le refresh token en cookie ; les JWT portent
  le `sessionId` ; `me` vérifie l'utilisateur (`tokenVersion`) puis la session active ;
  `refresh` émet uniquement un nouvel access token pour la même session sans reposer le
  cookie ; `logout` révoque la session courante sans incrémenter `tokenVersion` et efface
  le cookie ; `change-password` vérifie le mot de passe actuel, remplace son hash avec
  argon2, incrémente `tokenVersion` et révoque toutes les sessions actives de
  l'utilisateur.
- **Vérification email** : un code OTP `EMAIL_VERIFICATION` est généré, haché et envoyé par
  email à l'inscription ; `verify-email` le valide et marque le compte vérifié ;
  `resend-otp` invalide les anciens codes et en renvoie un nouveau avec une réponse
  générique anti-énumération.

---

## 📊 Statistiques

- **Endpoints :** 8

---

## 🔗 Liens Utiles

- [Index global](../../README.md)
- [Guide du domaine](./GUIDE.md)
- [Documentation des endpoints](./01-authentication.md)
- [Annexes du domaine](./99-annexes.md)
- [Conventions](../../api/conventions.md)
- [Erreurs partagées](../../errors/reference-erreurs.md)

---

**Dernière mise à jour** : 24 décembre 2026
