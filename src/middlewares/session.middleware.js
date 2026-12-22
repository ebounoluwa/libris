const repositories = require("../repositories");
const views = require("../views");
const rules = require("../rules/auth.rules");
const helpers = require("../helpers");

/**
 * Charge l'utilisateur du jeton, vérifie sa version de jetons puis attache sa projection publique.
 */
exports.verifyUserExists = async (req, res, next) => {
  try {
    const user = await repositories.findUserById(
      req.user.userId,
      views.USER_SESSION_VIEW,
    );

    rules.ensureUserExists(user);
    rules.ensureTokenVersionMatches(user, req.user.tokenVersion);

    const { tokenVersion: _tokenVersion, ...currentUser } = user;
    req.currentUser = currentUser;

    next();
  } catch (error) {
    next(error);
  }
};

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
