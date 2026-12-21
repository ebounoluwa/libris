const errors = require('../errors');
const utils = require('../utils');

/**
 * Lève une erreur si l'utilisateur est inconnu ou si le mot de passe ne correspond pas.
 */
exports.assertCredentialsValid = async (user, password) => {
    const isPasswordValid = user ? await utils.verifyPassword(password, user.passwordHash) : false;

    if (!user || !isPasswordValid) {
        throw errors.invalidCredentialsError();
    }
};
