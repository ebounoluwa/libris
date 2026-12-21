const errors = require('../errors');

/**
 * Lève une erreur si le nombre maximal de tentatives de vérification est atteint.
 */
exports.assertOtpAttemptsRemaining = (attempts, maxAttempts) => {
    // Le compteur a déjà été incrémenté pour la tentative qui vient d'échouer.
    if (attempts >= maxAttempts) {
        throw errors.otpMaxAttemptsReachedError();
    }
};
