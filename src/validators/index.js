/**
 * Point d'entrée de la couche validators.
 */

const authValidator = require("./auth.validator");
const bookValidator = require("./book.validator");
const memberValidator = require("./member.validator");
const loanValidator = require("./loan.validator");

module.exports = {
  ...authValidator,
  ...bookValidator,
  ...memberValidator,
  ...loanValidator,
};
