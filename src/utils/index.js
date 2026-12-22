/**
 * Point d'entrée de la couche utils.
 */

const passwordUtil = require("./password.util");
const jwtUtil = require("./jwt.util");
const escapeHtmlUtil = require("./escapeHtml.util");
const otpUtil = require("./otp.util");
const dateUtil = require("./date.util");
const cookieUtil = require("./cookie.util");
const cryptoUtil = require("./crypto.util");

module.exports = {
  ...passwordUtil,
  ...jwtUtil,
  ...escapeHtmlUtil,
  ...otpUtil,
  ...dateUtil,
  ...cookieUtil,
  ...cryptoUtil,
};
