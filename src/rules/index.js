/**
 * Point d'entrée de la couche rules.
 */

const authEmailAvailableRule = require('./auth.emailAvailable.rule');
const authOtpUsableRule = require('./auth.otpUsable.rule');
const authOtpNotExpiredRule = require('./auth.otpNotExpired.rule');
const authOtpAttemptsRemainingRule = require('./auth.otpAttemptsRemaining.rule');

module.exports = {
    ...authEmailAvailableRule,
    ...authOtpUsableRule,
    ...authOtpNotExpiredRule,
    ...authOtpAttemptsRemainingRule,
};
