const errors = require('../errors');

/**
 * Lève une erreur si l'utilisateur est inconnu ou si le mot de passe ne correspond pas.
 */
exports.assertCredentialsValid = (user, isPasswordValid) => {
    if (!user || !isPasswordValid) {
        throw errors.invalidCredentialsError();
    }
};
