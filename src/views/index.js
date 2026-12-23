/**
 * Point d'entrée de la couche views.
 */

const userView = require("./user.view");
const bookView = require("./book.view");

module.exports = {
  ...userView,
  ...bookView,
};
