const errors = require('../errors');

/**
 * Lève une erreur si le code OTP est absent, déjà consommé ou sans tentative restante.
 */
exports.assertOtpUsable = (otpCode, maxAttempts) => {
    if (!otpCode || otpCode.consumedAt) {
        throw errors.invalidOtpError();
    }

    if (otpCode.attempts >= maxAttempts) {
        throw errors.otpMaxAttemptsReachedError();
    }
};
