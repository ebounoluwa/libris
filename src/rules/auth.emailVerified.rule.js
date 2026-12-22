const errors = require('../errors');

/**
 * Lève une erreur si l'adresse email de l'utilisateur n'a pas encore été vérifiée.
 */
exports.assertEmailVerified = (user) => {
    if (!user?.emailVerified) {
        throw errors.emailNotVerifiedError();
    }
};
