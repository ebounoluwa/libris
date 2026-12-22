/**
 * Point d'entrée de la couche repositories.
 */

const userRepository = require("./user.repository");
const otpCodeRepository = require("./otpCode.repository");
const userSessionRepository = require("./userSession.repository");

module.exports = {
  ...userRepository,
  ...otpCodeRepository,
  ...userSessionRepository,
};
