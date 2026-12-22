# Plan de Refactoring : Système d'Authentification

## Objectif

Aligner le système d'authentification de `layered-backend-architecture` sur le style et les patterns de `ebulletin-backend`.

---

## Analyse Comparative

### 1. **Middleware d'authentification**

#### ebulletin-backend

- Middleware autonome et autosuffisant
- Vérifie directement le JWT sans déléguer à un helper
- Extrait et valide le Bearer token inline
- Vérifie les champs requis du payload (`userId`, `sessionId`, `tokenVersion`, `type`)
- Vérifie que `type === 'access'`
- Pas d'appel DB — vérification purement locale
- Attache `req.user` avec le payload décodé

#### layered-backend-architecture (état actuel)

- Middleware délègue à `helpers.resolveUserFromAccessToken()`
- Helper extrait le token avec `extractBearerToken()`
- Helper décode avec `decodeToken()` qui masque les erreurs
- Helper charge l'utilisateur depuis la DB
- Attache l'utilisateur complet à `req.user`

**Différences clés :**

- ebulletin : middleware autonome, pas d'appel DB
- layered : délégation excessive, charge l'utilisateur inutilement

---

### 2. **Règles métier (Rules)**

#### ebulletin-backend

- Préfixe `ensure*` (ex: `ensurePasswordIsValid`, `ensureRefreshTokenType`)
- Lève des erreurs spécifiques
- Règles granulaires et ciblées

#### layered-backend-architecture (état actuel)

- Préfixe `assert*` (ex: `assertTokenValid`, `assertCredentialsValid`)
- Mêmes responsabilités mais nomenclature différente

**Différences clés :**

- ebulletin : `ensure*`
- layered : `assert*`

---

### 3. **Helpers d'authentification**

#### ebulletin-backend

- `generateAccessToken(user, sessionId)` - génère uniquement l'access token
- `generateAuthTokens(user, sessionId)` - génère la paire access + refresh
- `verifyRefreshToken(token)` - vérifie et décode le refresh token, vérifie le type
- `generateUniqueSession(userId, ipAddress, userAgent)` - crée une session en DB
- Pas de fonction `extractBearerToken` séparée
- Pas de fonction `decodeToken` séparée
- Laisse les erreurs JWT se propager naturellement

#### layered-backend-architecture (état actuel)

- `extractBearerToken()` - fonction dédiée pour extraire le token
- `decodeToken()` - wrapper qui masque les erreurs avec try-catch silencieux
- `verifyAccessToken()` - wrapper qui retourne null en cas d'erreur
- `verifyRefreshToken()` - wrapper qui retourne null en cas d'erreur
- `issueSession()` - génère les tokens mais ne gère pas les sessions DB
- `resolveUserFromAccessToken()` - charge l'utilisateur depuis la DB
- `resolveUserFromRefreshToken()` - charge l'utilisateur depuis la DB

**Différences clés :**

- ebulletin : laisse les erreurs se propager, pas de wrappers défensifs
- layered : masque les erreurs avec des try-catch, plus de fonctions intermédiaires

---

### 4. **Gestion des erreurs**

#### ebulletin-backend

- Erreurs JWT propagées naturellement
- Middleware attrape avec try-catch et convertit en `tokenInvalidOrExpiredError()`
- Erreurs spécifiques : `invalidTokenTypeError()`, `invalidRefreshTokenError()`, `tokenVersionMismatchError()`, `sessionExpiredError()`, `sessionRevokedError()`

#### layered-backend-architecture (état actuel)

- Helpers masquent les erreurs et retournent `null`
- Règles lèvent `unauthorizedError()` générique
- Moins de granularité dans les erreurs

---

## Plan d'Action

### Phase 1 : Renommer les règles (assert* → ensure*)

**Issue #42 existante**

**Fichiers à modifier :**

- `src/rules/auth.rules.js` - renommer toutes les fonctions
- `src/helpers/auth.helper.js` - mettre à jour les appels
- `src/services/auth.service.js` - mettre à jour les appels
- `tests/unit/rules/*.test.js` - mettre à jour les tests

**Liste des renommages :**

- `assertEmailAvailable` → `ensureEmailAvailable`
- `assertEmailVerified` → `ensureEmailVerified`
- `assertCredentialsValid` → `ensureCredentialsValid`
- `assertTokenValid` → `ensureTokenValid`
- `assertTokenVersionMatches` → `ensureTokenVersionMatches`
- `assertUserExists` → `ensureUserExists`
- `assertOtpUsable` → `ensureOtpUsable`
- `assertOtpNotExpired` → `ensureOtpNotExpired`
- `assertOtpAttemptsRemaining` → `ensureOtpAttemptsRemaining`
- `assertOtpCodeMatches` → `ensureOtpCodeMatches`

---

### Phase 2 : Supprimer les abstractions inutiles

**Issue #41 complétée** (decodeToken supprimé)
**Issue #43 existante** (simplifier extractBearerToken)

**Actions :**

1. ~~Supprimer `decodeToken()`~~ ✅ Fait
2. Simplifier `extractBearerToken()` ou l'inline dans le middleware
3. Modifier `verifyAccessToken()` et `verifyRefreshToken()` pour laisser les erreurs se propager
4. Supprimer ou simplifier `resolveUserFromAccessToken()` et `resolveUserFromRefreshToken()`

---

### Phase 3 : Refactoriser le middleware authenticate

**Issue #44 existante**

**Objectif :** Rendre le middleware autonome comme dans ebulletin-backend

**Changements :**

1. Ne plus appeler `helpers.resolveUserFromAccessToken()`
2. Extraire et vérifier le Bearer token directement dans le middleware
3. Décoder le JWT avec `jwt.verify()` directement
4. Vérifier les champs du payload : `userId`, `tokenVersion`, `type` (si applicable)
5. Ne PAS charger l'utilisateur depuis la DB
6. Attacher uniquement le payload décodé à `req.user`
7. Laisser les erreurs JWT se propager et les convertir en erreurs métier

**Code cible :**

```javascript
exports.authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(errors.unauthorizedError());
    }

    const token = authHeader.split(" ")[1];
    const payload = jwt.verify(token, config.jwt.secret);

    // Vérifier les champs requis
    if (!payload.userId || !payload.tokenVersion) {
      return next(errors.unauthorizedError());
    }

    req.user = {
      userId: payload.userId,
      tokenVersion: payload.tokenVersion,
    };

    next();
  } catch (error) {
    return next(errors.unauthorizedError());
  }
};
```

---

### Phase 4 : Nettoyer les helpers redondants

**Issue #45 existante**

**Actions :**

1. Supprimer `resolveUserFromAccessToken()` - non utilisé après refactor du middleware
2. Supprimer `resolveUserFromRefreshToken()` - peut-être déplacé dans le service refresh
3. Garder `issueSession()` mais le renommer en `generateAuthTokens()` pour cohérence
4. Ajouter `generateAccessToken()` pour le refresh (génère uniquement l'access token)

---

### Phase 5 : Ajouter des erreurs spécifiques (optionnel)

**Nouvelles erreurs à créer :**

- `invalidTokenTypeError()` - quand type !== 'access' ou 'refresh'
- `tokenVersionMismatchError()` - version de token ne correspond pas
- `sessionExpiredError()` - session expirée
- `sessionRevokedError()` - session révoquée

---

## Résumé des Issues

| #   | Titre                                | État         | Phase   |
| --- | ------------------------------------ | ------------ | ------- |
| #41 | Supprimer decodeToken                | ✅ Complétée | Phase 2 |
| #42 | Renommer assert* → ensure*           | 📝 Ouverte   | Phase 1 |
| #43 | Simplifier extractBearerToken        | 📝 Ouverte   | Phase 2 |
| #44 | Refactoriser authenticate middleware | 📝 Ouverte   | Phase 3 |
| #45 | Nettoyer helpers redondants          | 📝 Ouverte   | Phase 4 |

---

## Ordre d'exécution recommandé

1. **Phase 1** (#42) - Renommer assert* → ensure*
   - Impact : Nomenclature uniquement
   - Risque : Faible
   - Tests : Tous doivent passer

2. **Phase 3** (#44) - Refactoriser authenticate middleware
   - Impact : Architecture du middleware
   - Risque : Moyen (change le comportement)
   - Tests : Peuvent nécessiter des ajustements

3. **Phase 2** (#43) - Simplifier extractBearerToken
   - Impact : Faible si inline dans middleware
   - Risque : Faible
   - Tests : Doivent passer

4. **Phase 4** (#45) - Nettoyer helpers redondants
   - Impact : Nettoyage de code mort
   - Risque : Faible
   - Tests : Ne devraient pas casser

5. **Phase 5** (optionnel) - Ajouter erreurs spécifiques
   - Impact : Meilleure granularité des erreurs
   - Risque : Faible
   - Tests : Peuvent bénéficier de messages plus précis

---

## Critères de succès

✅ Tous les tests passent  
✅ Le middleware authenticate est autonome (pas d'appel DB)  
✅ Les helpers ne masquent plus les erreurs  
✅ Nomenclature cohérente avec ebulletin-backend (ensure*)  
✅ Pas de code mort (helpers inutilisés supprimés)  
✅ Style de code aligné avec ebulletin-backend
