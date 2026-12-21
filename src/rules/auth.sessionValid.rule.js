const errors = require('../errors');

/**
 * Lève une erreur si l'utilisateur de la session est introuvable ou si sa version de jetons diffère.
 */
exports.assertSessionValid = (user, tokenVersion) => {
    if (!user || user.tokenVersion !== tokenVersion) {
        throw errors.unauthorizedError();
    }
};
