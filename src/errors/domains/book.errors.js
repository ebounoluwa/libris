const { createError } = require("../errorFactory.error");
const ERROR_CODES = require("../codes");
const { HTTP_STATUS } = require("../../constants");

/**
 * Erreur 404 — aucun livre ne correspond à cet identifiant.
 */
exports.bookNotFoundError = (
  message = "Livre introuvable.",
  errorCode = ERROR_CODES.BOOK_NOT_FOUND,
) => createError(message, HTTP_STATUS.NOT_FOUND, errorCode);

/**
 * Erreur 409 — un livre avec le même ISBN existe déjà.
 */
exports.bookIsbnAlreadyExistsError = (
  message = "Un livre avec cet ISBN existe déjà.",
  errorCode = ERROR_CODES.BOOK_ISBN_ALREADY_EXISTS,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);

/**
 * Erreur 409 — le nouveau total d'exemplaires est inférieur aux exemplaires prêtés.
 */
exports.bookCopiesBelowLoanedError = (
  message = "Le nombre total d'exemplaires ne peut pas être inférieur au nombre d'exemplaires prêtés.",
  errorCode = ERROR_CODES.BOOK_COPIES_BELOW_LOANED,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);

/**
 * Erreur 409 — suppression refusée car des prêts référencent le livre.
 */
exports.bookHasLoansError = (
  message = "Suppression impossible : des prêts référencent ce livre.",
  errorCode = ERROR_CODES.BOOK_HAS_LOANS,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);
