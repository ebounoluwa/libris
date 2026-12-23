/**
 * Point d'entrée de la couche validators.
 */

const authValidator = require("./auth.validator");
const bookValidator = require("./book.validator");
const memberValidator = require("./member.validator");

module.exports = {
  ...authValidator,
  ...bookValidator,
  ...memberValidator,
};
