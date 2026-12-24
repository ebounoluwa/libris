/**
 * Point d'entrée des constantes partagées.
 */

const httpStatus = require("./httpStatus.constant");
const role = require("./role.constant");
const memberStatus = require("./memberStatus.constant");
const loanStatus = require("./loanStatus.constant");
const otpPurpose = require("./otpPurpose.constant");
const validationMessages = require("./validationMessages.constant");

module.exports = {
  ...httpStatus,
  ...role,
  ...memberStatus,
  ...loanStatus,
  ...otpPurpose,
  ...validationMessages,
};
