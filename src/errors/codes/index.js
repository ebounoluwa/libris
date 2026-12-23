/**
 * Réexporte tous les codes d'erreur, regroupés par domaine.
 */

const commonErrorCodes = require("./common.error.codes");
const { AUTH_ERROR_CODES } = require("./auth.error.codes");
const { BOOK_ERROR_CODES } = require("./book.error.codes");

module.exports = {
  ...commonErrorCodes,
  ...AUTH_ERROR_CODES,
  ...BOOK_ERROR_CODES,
};
