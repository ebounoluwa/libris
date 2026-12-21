const errors = require('../errors');

/**
 * Lève une erreur si le code OTP est absent, déjà consommé ou sans tentative restante.
 */
exports.assertOtpUsable = (otpCode, maxAttempts) => {
    // Aucun code actif exploitable : on répond comme pour un code invalide.
    if (!otpCode || otpCode.consumedAt) {
        throw errors.invalidOtpError();
    }

    // Le quota de tentatives est déjà épuisé : 429 dédié.
    if (otpCode.attempts >= maxAttempts) {
        throw errors.otpMaxAttemptsReachedError();
    }
};
