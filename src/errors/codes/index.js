/**
 * Réexporte tous les codes d'erreur, regroupés par domaine.
 */

const commonErrorCodes = require("./common.error.codes");
const { AUTH_ERROR_CODES } = require("./auth.error.codes");
const { BOOK_ERROR_CODES } = require("./book.error.codes");
const { MEMBER_ERROR_CODES } = require("./member.error.codes");
const { LOAN_ERROR_CODES } = require("./loan.error.codes");

module.exports = {
  ...commonErrorCodes,
  ...AUTH_ERROR_CODES,
  ...BOOK_ERROR_CODES,
  ...MEMBER_ERROR_CODES,
  ...LOAN_ERROR_CODES,
};
