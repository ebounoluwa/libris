/**
 * Point d'entrée de la couche rules.
 */

const authEmailAvailableRule = require('./auth.emailAvailable.rule');
const authEmailVerifiedRule = require('./auth.emailVerified.rule');
const authOtpUsableRule = require('./auth.otpUsable.rule');
const authOtpNotExpiredRule = require('./auth.otpNotExpired.rule');
const authOtpAttemptsRemainingRule = require('./auth.otpAttemptsRemaining.rule');
const authOtpCodeMatchesRule = require('./auth.otpCodeMatches.rule');

module.exports = {
    ...authEmailAvailableRule,
    ...authEmailVerifiedRule,
    ...authOtpUsableRule,
    ...authOtpNotExpiredRule,
    ...authOtpAttemptsRemainingRule,
    ...authOtpCodeMatchesRule,
};
