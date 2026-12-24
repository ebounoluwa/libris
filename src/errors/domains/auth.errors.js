const { createError } = require("../errorFactory.error");
const ERROR_CODES = require("../codes");
const { HTTP_STATUS } = require("../../constants");

/**
 * Erreur 409 — email déjà utilisé lors de l'inscription.
 */
exports.emailAlreadyExistsError = (
  message = "Cette adresse email est déjà utilisée.",
  errorCode = ERROR_CODES.EMAIL_ALREADY_EXISTS,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);

/**
 * Erreur 401 — email inconnu ou mot de passe incorrect à la connexion.
 */
exports.invalidCredentialsError = (
  message = "Email ou mot de passe incorrect.",
  errorCode = ERROR_CODES.INVALID_CREDENTIALS,
) => createError(message, HTTP_STATUS.UNAUTHORIZED, errorCode);

/**
 * Erreur 400 — mot de passe actuel incorrect lors d'un changement de mot de passe.
 */
exports.invalidCurrentPasswordError = (
  message = "Mot de passe actuel incorrect.",
  errorCode = ERROR_CODES.INVALID_CURRENT_PASSWORD,
) => createError(message, HTTP_STATUS.BAD_REQUEST, errorCode);

/**
 * Erreur 400 — le nouveau mot de passe est identique à l'actuel.
 */
exports.passwordUnchangedError = (
  message = "Le nouveau mot de passe doit être différent du mot de passe actuel.",
  errorCode = ERROR_CODES.PASSWORD_UNCHANGED,
) => createError(message, HTTP_STATUS.BAD_REQUEST, errorCode);

/**
 * Erreur 400 — jeton de réinitialisation absent, expiré, invalide ou déjà utilisé.
 */
exports.invalidPasswordResetTokenError = (
  message = "Lien de réinitialisation invalide ou expiré.",
  errorCode = ERROR_CODES.INVALID_PASSWORD_RESET_TOKEN,
  data = { requiresNewCode: true },
) => createError(message, HTTP_STATUS.BAD_REQUEST, errorCode, data);

/**
 * Erreur 403 — connexion refusée avant vérification de l'adresse email.
 */
exports.emailNotVerifiedError = (
  message = "Adresse email non vérifiée. Consultez l'email envoyé à l'inscription.",
  errorCode = ERROR_CODES.EMAIL_NOT_VERIFIED,
) => createError(message, HTTP_STATUS.FORBIDDEN, errorCode);

/**
 * Erreur 400 — code OTP absent, déjà consommé ou incorrect.
 */
exports.invalidOtpError = (
  message = "Code de vérification invalide.",
  errorCode = ERROR_CODES.INVALID_OTP,
  data = { requiresNewCode: true },
) => createError(message, HTTP_STATUS.BAD_REQUEST, errorCode, data);

/**
 * Erreur 400 — code OTP expiré.
 */
exports.otpExpiredError = (
  message = "Code de vérification expiré.",
  errorCode = ERROR_CODES.OTP_EXPIRED,
  data = { requiresNewCode: true },
) => createError(message, HTTP_STATUS.BAD_REQUEST, errorCode, data);

/**
 * Erreur 429 — nombre maximal de tentatives de vérification atteint.
 */
exports.otpMaxAttemptsReachedError = (
  message = "Nombre maximal de tentatives de vérification atteint.",
  errorCode = ERROR_CODES.OTP_MAX_ATTEMPTS_REACHED,
  data = { requiresNewCode: true },
) => createError(message, HTTP_STATUS.TOO_MANY_REQUESTS, errorCode, data);

/**
 * Erreur 401 — token JWT invalide, expiré ou mal formé.
 */
exports.tokenInvalidOrExpiredError = (
  message = "Token invalide ou expiré.",
  errorCode = ERROR_CODES.TOKEN_INVALID_OR_EXPIRED,
) => createError(message, HTTP_STATUS.UNAUTHORIZED, errorCode);

/**
 * Erreur 401 — type de token incorrect (refresh utilisé à la place d'access ou vice versa).
 */
exports.invalidTokenTypeError = (
  message = "Type de token invalide.",
  errorCode = ERROR_CODES.INVALID_TOKEN_TYPE,
) => createError(message, HTTP_STATUS.UNAUTHORIZED, errorCode);

/**
 * Erreur 401 — version de token ne correspond pas (tokens révoqués).
 */
exports.tokenVersionMismatchError = (
  message = "Session révoquée. Veuillez vous reconnecter.",
  errorCode = ERROR_CODES.TOKEN_VERSION_MISMATCH,
) => createError(message, HTTP_STATUS.UNAUTHORIZED, errorCode);

/**
 * Erreur 401 — session introuvable en base.
 */
exports.sessionNotFoundError = (
  message = "Session introuvable. Veuillez vous reconnecter.",
  errorCode = ERROR_CODES.SESSION_NOT_FOUND,
) => createError(message, HTTP_STATUS.UNAUTHORIZED, errorCode);

/**
 * Erreur 401 — session expirée.
 */
exports.sessionExpiredError = (
  message = "Session expirée. Veuillez vous reconnecter.",
  errorCode = ERROR_CODES.SESSION_EXPIRED,
) => createError(message, HTTP_STATUS.UNAUTHORIZED, errorCode);

/**
 * Erreur 401 — session révoquée.
 */
exports.sessionRevokedError = (
  message = "Session révoquée. Veuillez vous reconnecter.",
  errorCode = ERROR_CODES.SESSION_REVOKED,
) => createError(message, HTTP_STATUS.UNAUTHORIZED, errorCode);
