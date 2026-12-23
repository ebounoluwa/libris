/**
 * Point d'entrée de la couche repositories.
 */

const userRepository = require("./user.repository");
const otpCodeRepository = require("./otpCode.repository");
const userSessionRepository = require("./userSession.repository");
const bookRepository = require("./book.repository");
const memberRepository = require("./member.repository");

module.exports = {
  ...userRepository,
  ...otpCodeRepository,
  ...userSessionRepository,
  ...bookRepository,
  ...memberRepository,
};
