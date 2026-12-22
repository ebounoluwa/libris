const jwt = require("jsonwebtoken");
const config = require("../config");
const errors = require("../errors");

/**
 * Authentifie la requête via l'access token JWT.
 *
 * Payload attendu : { userId, sessionId, tokenVersion, type }
 *
 * 1. Header Authorization présent et format Bearer
 * 2. JWT valide (signature + expiration)
 * 3. Tous les champs du payload sont présents
 * 4. type === 'access'
 *
 * Aucun appel DB — vérification purement locale.
 * req.user = payload décodé.
 */
exports.authenticate = (req, res, next) => {
  try {
    // Récupération du header Authorization
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(errors.tokenInvalidOrExpiredError());
    }

    // Extraction et vérification du token
    const token = authHeader.split(" ")[1];

    const payload = jwt.verify(token, config.jwt.accessSecret);

    // Vérifier la présence de tous les champs du payload
    const requiredFields = ["userId", "sessionId", "tokenVersion", "type"];

    for (const field of requiredFields) {
      if (payload[field] === undefined || payload[field] === null) {
        return next(errors.tokenInvalidOrExpiredError());
      }
    }

    // Vérification du type de token
    if (payload.type !== "access") {
      return next(errors.invalidTokenTypeError());
    }

    // Mise à disposition des données du token
    req.user = {
      userId: payload.userId,
      sessionId: payload.sessionId,
      tokenVersion: payload.tokenVersion,
      type: payload.type,
    };

    next();
  } catch (error) {
    // Token invalide, expiré ou mal formé
    return next(errors.tokenInvalidOrExpiredError());
  }
};

/**
 * Factory d'autorisation : n'autorise que les rôles fournis après `authenticate`.
 */
exports.authorize =
  (...roles) =>
  (req, res, next) => {
    if (!req.currentUser) {
      return next(errors.unauthorizedError());
    }

    if (!roles.includes(req.currentUser.role)) {
      return next(errors.forbiddenError());
    }

    return next();
  };
