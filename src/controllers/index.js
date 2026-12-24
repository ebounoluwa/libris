/**
 * Point d'entrée de la couche controllers.
 */

const authController = require("./auth.controller");
const bookController = require("./book.controller");
const memberController = require("./member.controller");
const loanController = require("./loan.controller");

module.exports = {
  ...authController,
  ...bookController,
  ...memberController,
  ...loanController,
};
