/**
 * Point d'entrée de la couche views.
 */

const userView = require("./user.view");
const bookView = require("./book.view");
const memberView = require("./member.view");
const loanView = require("./loan.view");

module.exports = {
  ...userView,
  ...bookView,
  ...memberView,
  ...loanView,
};
