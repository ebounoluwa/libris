const errors = require('../errors');

/**
 * Lève une erreur si l'utilisateur attendu est introuvable.
 */
exports.assertUserExists = (user) => {
    if (!user) {
        throw errors.unauthorizedError();
    }
};
