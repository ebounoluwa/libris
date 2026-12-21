const errors = require('../errors');

/**
 * Lève une erreur si le code OTP fourni ne correspond pas au hash stocké.
 */
exports.assertOtpCodeMatches = (isCodeValid) => {
    if (!isCodeValid) {
        throw errors.invalidOtpError();
    }
};
