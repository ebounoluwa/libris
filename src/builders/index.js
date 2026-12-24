/**
 * Point d'entrée de la couche builders.
 */

const userBuilder = require("./user.builder");
const otpCodeBuilder = require("./otpCode.builder");
const sessionBuilder = require("./session.builder");
const bookBuilder = require("./book.builder");
const memberBuilder = require("./member.builder");
const loanBuilder = require("./loan.builder");

module.exports = {
  ...userBuilder,
  ...otpCodeBuilder,
  ...sessionBuilder,
  ...bookBuilder,
  ...memberBuilder,
  ...loanBuilder,
};
