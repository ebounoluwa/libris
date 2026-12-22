const errors = require('../errors');

/**
 * Lève une erreur si la version de jetons de l'utilisateur ne correspond plus à celle du jeton.
 */
exports.assertTokenVersionMatches = (user, tokenVersion) => {
    if (!user || user.tokenVersion !== tokenVersion) {
        throw errors.unauthorizedError();
    }
};
