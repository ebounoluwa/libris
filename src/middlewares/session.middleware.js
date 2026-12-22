const helpers = require("../helpers");

/**
 * Vérifie que la session portée par le jeton existe, n'est ni expirée ni révoquée.
 */
exports.verifySession = async (req, res, next) => {
  try {
    const userSession = await helpers.findActiveSession(req.user.sessionId);

    req.currentSession = userSession;

    next();
  } catch (error) {
    next(error);
  }
};
