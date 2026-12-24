const { createError } = require("../errorFactory.error");
const ERROR_CODES = require("../codes");
const { HTTP_STATUS } = require("../../constants");

/**
 * Erreur 404 — aucun prêt ne correspond à cet identifiant.
 */
exports.loanNotFoundError = (
  message = "Prêt introuvable.",
  errorCode = ERROR_CODES.LOAN_NOT_FOUND,
) => createError(message, HTTP_STATUS.NOT_FOUND, errorCode);

/**
 * Erreur 409 — le prêt a déjà été retourné.
 */
exports.loanAlreadyReturnedError = (
  message = "Ce prêt a déjà été retourné.",
  errorCode = ERROR_CODES.LOAN_ALREADY_RETURNED,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);

/**
 * Erreur 409 — le membre a déjà un prêt actif pour ce livre.
 */
exports.loanAlreadyActiveError = (
  message = "Ce membre a déjà un prêt actif pour ce livre.",
  errorCode = ERROR_CODES.LOAN_ALREADY_ACTIVE,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);

/**
 * Erreur 409 — le membre a atteint son quota de prêts actifs.
 */
exports.loanQuotaExceededError = (
  message = "Quota maximal de prêts actifs atteint pour ce membre.",
  errorCode = ERROR_CODES.LOAN_QUOTA_EXCEEDED,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);

/**
 * Erreur 409 — aucun exemplaire du livre n'est disponible.
 */
exports.bookUnavailableError = (
  message = "Aucun exemplaire disponible pour ce livre.",
  errorCode = ERROR_CODES.BOOK_UNAVAILABLE,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);
