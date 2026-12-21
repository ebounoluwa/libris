const errors = require('../errors');

/**
 * Lève une erreur si la date d'expiration du code OTP est atteinte ou dépassée.
 */
exports.assertOtpNotExpired = (otpCode, now) => {
    if (otpCode.expiresAt.getTime() <= now.getTime()) {
        throw errors.otpExpiredError();
    }
};
