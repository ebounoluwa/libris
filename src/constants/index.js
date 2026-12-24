/**
 * Point d'entrée des constantes partagées.
 */

const httpStatus = require("./httpStatus.constant");
const role = require("./role.constant");
const memberStatus = require("./memberStatus.constant");
const loanStatus = require("./loanStatus.constant");
const otpPurpose = require("./otpPurpose.constant");
const commonMessages = require("./commonMessages.constant");
const authMessages = require("./authMessages.constant");
const memberMessages = require("./memberMessages.constant");
const bookMessages = require("./bookMessages.constant");
const loanMessages = require("./loanMessages.constant");

module.exports = {
  ...httpStatus,
  ...role,
  ...memberStatus,
  ...loanStatus,
  ...otpPurpose,
  ...commonMessages,
  ...authMessages,
  ...memberMessages,
  ...bookMessages,
  ...loanMessages,
};
