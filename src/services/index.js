/**
 * Point d'entrée de la couche services.
 */

const authService = require("./auth.service");
const bookService = require("./book.service");
const memberService = require("./member.service");
const notifications = require("./notifications");

module.exports = {
  ...authService,
  ...bookService,
  ...memberService,
  ...notifications,
};
