/**
 * Point d'entrée de la couche services.
 */

const authService = require("./auth.service");
const bookService = require("./book.service");
const notifications = require("./notifications");

module.exports = {
  ...authService,
  ...bookService,
  ...notifications,
};
