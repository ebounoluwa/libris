/**
 * Barrel des fabriques d'erreurs par domaine.
 */

const commonErrors = require("./common.errors");
const authErrors = require("./auth.errors");
const bookErrors = require("./book.errors");
const memberErrors = require("./member.errors");
const loanErrors = require("./loan.errors");

module.exports = {
  ...commonErrors,
  ...authErrors,
  ...bookErrors,
  ...memberErrors,
  ...loanErrors,
};
