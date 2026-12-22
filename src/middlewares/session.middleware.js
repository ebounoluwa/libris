const repositories = require("../repositories");
const rules = require("../rules/auth.rules");
const utils = require("../utils");

/**
 * Vérifie que la session du jeton existe en base, n'est pas expirée et n'est pas révoquée.
 *
 *   - Requête DB : UserSession (par sessionIdHash).
 *   - Set req.currentSession.
 */
exports.verifySession = async (req, res, next) => {
  try {
    const sessionId = req.user.sessionId;
    const sessionIdHash = utils.hashSha256(sessionId);

    const userSession =
      await repositories.findSessionBySessionId(sessionIdHash);

    // Vérification de l'existence de la session.
    rules.ensureSessionExists(userSession);

    // Vérification de la validité de la session (ni expirée, ni révoquée).
    rules.ensureSessionIsValid(userSession);

    // Mise à disposition de la session.
    req.currentSession = userSession;

    next();
  } catch (error) {
    next(error);
  }
};
