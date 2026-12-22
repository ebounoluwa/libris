/**
 * Point d'entrée de la couche builders.
 */

const userBuilder = require("./user.builder");
const otpCodeBuilder = require("./otpCode.builder");
const sessionBuilder = require("./session.builder");

module.exports = {
  ...userBuilder,
  ...otpCodeBuilder,
  ...sessionBuilder,
};
