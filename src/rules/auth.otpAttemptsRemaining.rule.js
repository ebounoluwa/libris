const errors = require('../errors');

/**
 * Lève une erreur si le nombre maximal de tentatives de vérification est atteint.
 */
exports.assertOtpAttemptsRemaining = (attempts, maxAttempts) => {
    if (attempts >= maxAttempts) {
        throw errors.otpMaxAttemptsReachedError();
    }
};
