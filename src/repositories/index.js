/**
 * Point d'entrée de la couche repositories.
 */

const userRepository = require("./user.repository");
const otpCodeRepository = require("./otpCode.repository");
const passwordResetTokenRepository = require("./passwordResetToken.repository");
const userSessionRepository = require("./userSession.repository");
const bookRepository = require("./book.repository");
const memberRepository = require("./member.repository");
const loanRepository = require("./loan.repository");

module.exports = {
  ...userRepository,
  ...otpCodeRepository,
  ...passwordResetTokenRepository,
  ...userSessionRepository,
  ...bookRepository,
  ...memberRepository,
  ...loanRepository,
};
