const errors = require('../errors');

/**
 * Lève une erreur si le code OTP fourni ne correspond pas au hash stocké.
 */
exports.assertOtpCodeMatches = (isCodeValid) => {
    // Appelée après l'incrément des tentatives pour signaler le code incorrect (400).
    if (!isCodeValid) {
        throw errors.invalidOtpError();
    }
};
