const repositories = require("../repositories");
const views = require("../views");
const rules = require("../rules/auth.rules");

/**
 * Charge l'utilisateur du jeton et vérifie que sa version de jetons est toujours valide.
 *
 *   - Requête DB : USER_SESSION_VIEW.
 *   - Vérifie user.tokenVersion === decoded.tokenVersion.
 *   - Set req.currentUser.
 */
exports.verifyUserExists = async (req, res, next) => {
  try {
    const userId = req.user.userId;

    const user = await repositories.findUserById(
      userId,
      views.USER_SESSION_VIEW,
    );

    // Vérification de l'existence de l'utilisateur.
    rules.ensureUserExists(user);

    // Vérification de la version des jetons.
    rules.ensureTokenVersionMatches(user, req.user.tokenVersion);

    // Mise à disposition de l'utilisateur connecté, sans champ technique.
    const { tokenVersion: _tokenVersion, ...currentUser } = user;
    req.currentUser = currentUser;

    next();
  } catch (error) {
    next(error);
  }
};
