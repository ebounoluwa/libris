/**
 * Point d'entrée des templates d'email.
 */

const emailVerificationCode = require("./auth/emailVerificationCode.template");
const passwordResetCode = require("./auth/passwordResetCode.template");

module.exports = {
  ...emailVerificationCode,
  ...passwordResetCode,
};
