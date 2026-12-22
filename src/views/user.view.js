/** Projection publique du modèle User (champs renvoyés dans les réponses). */
exports.USER_PUBLIC_VIEW = {
  id: true,
  name: true,
  email: true,
  role: true,
  emailVerified: true,
  createdAt: true,
  updatedAt: true,
};

/** Projection d'authentification : champs publics enrichis des données de session. */
exports.USER_AUTH_VIEW = {
  ...exports.USER_PUBLIC_VIEW,
  passwordHash: true,
  tokenVersion: true,
};

/** Projection des routes protégées : champs publics enrichis de la version des jetons. */
exports.USER_SESSION_VIEW = {
  ...exports.USER_PUBLIC_VIEW,
  tokenVersion: true,
};
