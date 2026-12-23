const { createError } = require("../errorFactory.error");
const ERROR_CODES = require("../codes");
const { HTTP_STATUS } = require("../../constants");

/**
 * Erreur 404 — aucun membre ne correspond à cet identifiant.
 */
exports.memberNotFoundError = (
  message = "Membre introuvable.",
  errorCode = ERROR_CODES.MEMBER_NOT_FOUND,
) => createError(message, HTTP_STATUS.NOT_FOUND, errorCode);

/**
 * Erreur 409 — un membre avec le même email existe déjà.
 */
exports.memberEmailAlreadyExistsError = (
  message = "Un membre avec cet email existe déjà.",
  errorCode = ERROR_CODES.MEMBER_EMAIL_ALREADY_EXISTS,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);

/**
 * Erreur 409 — le membre est suspendu.
 */
exports.memberSuspendedError = (
  message = "Ce membre est suspendu.",
  errorCode = ERROR_CODES.MEMBER_SUSPENDED,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);

/**
 * Erreur 409 — suppression refusée car des prêts référencent le membre.
 */
exports.memberHasLoansError = (
  message = "Suppression impossible : des prêts référencent ce membre.",
  errorCode = ERROR_CODES.MEMBER_HAS_LOANS,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);
