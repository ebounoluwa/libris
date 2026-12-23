/**
 * Point d'entrée de la couche builders.
 */

const userBuilder = require("./user.builder");
const otpCodeBuilder = require("./otpCode.builder");
const sessionBuilder = require("./session.builder");
const bookBuilder = require("./book.builder");

module.exports = {
  ...userBuilder,
  ...otpCodeBuilder,
  ...sessionBuilder,
  ...bookBuilder,
};
