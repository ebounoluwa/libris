/**
 * Point d'entrée de la couche rules.
 */

const authRules = require("./auth.rules");
const bookRules = require("./book.rules");
const memberRules = require("./member.rules");
const loanRules = require("./loan.rules");

module.exports = {
  ...authRules,
  ...bookRules,
  ...memberRules,
  ...loanRules,
};
