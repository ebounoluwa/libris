const jwt = require("jsonwebtoken");
const config = require("../config");

/**
 * Génère un access token signé (type 'access') à partir de l'utilisateur et de sa session.
 */
exports.generateAccessToken = (user, sessionId) =>
  jwt.sign(
    {
      userId: user.id,
      sessionId,
      tokenVersion: user.tokenVersion,
      type: "access",
    },
    config.jwt.accessSecret,
    {
      expiresIn: config.jwt.accessExpiresIn,
    },
  );

/**
 * Vérifie un access token et contrôle son type.
 */
exports.verifyAccessToken = (token) => {
  const payload = jwt.verify(token, config.jwt.accessSecret);

  if (payload.type !== "access") {
    throw new jwt.JsonWebTokenError("Type de jeton invalide.");
  }

  return payload;
};

/**
 * Vérifie un refresh token et contrôle son type.
 */
exports.verifyRefreshToken = (token) => {
  const payload = jwt.verify(token, config.jwt.refreshSecret);

  if (payload.type !== "refresh") {
    throw new jwt.JsonWebTokenError("Type de jeton invalide.");
  }

  return payload;
};

/**
 * Génère la paire access + refresh à partir de l'utilisateur et de sa session.
 * L'access est délégué à `generateAccessToken` ; le refresh est signé ici (type 'refresh').
 */
exports.generateAuthTokens = (user, sessionId) => ({
  accessToken: exports.generateAccessToken(user, sessionId),
  refreshToken: jwt.sign(
    {
      userId: user.id,
      sessionId,
      tokenVersion: user.tokenVersion,
      type: "refresh",
    },
    config.jwt.refreshSecret,
    {
      expiresIn: config.jwt.refreshExpiresIn,
    },
  ),
});
