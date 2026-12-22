const errors = require('../errors');

/**
 * Lève une erreur si le jeton n'a pas pu être décodé et validé.
 */
exports.assertTokenValid = (tokenPayload) => {
    if (!tokenPayload) {
        throw errors.unauthorizedError();
    }
};
