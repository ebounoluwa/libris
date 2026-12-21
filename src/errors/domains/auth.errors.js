const { createError } = require('../errorFactory.error');
const ERROR_CODES = require('../codes');
const { HTTP_STATUS } = require('../../constants');

/**
 * Erreur 409 — email déjà utilisé lors de l'inscription.
 */
exports.emailAlreadyExistsError = (
    message = 'Cette adresse email est déjà utilisée.',
    errorCode = ERROR_CODES.EMAIL_ALREADY_EXISTS,
) => createError(message, HTTP_STATUS.CONFLICT, errorCode);

/**
 * Erreur 400 — code OTP absent, déjà consommé ou incorrect.
 */
exports.invalidOtpError = (message = 'Code de vérification invalide.', errorCode = ERROR_CODES.INVALID_OTP) =>
    createError(message, HTTP_STATUS.BAD_REQUEST, errorCode);

/**
 * Erreur 400 — code OTP expiré.
 */
exports.otpExpiredError = (message = 'Code de vérification expiré.', errorCode = ERROR_CODES.OTP_EXPIRED) =>
    createError(message, HTTP_STATUS.BAD_REQUEST, errorCode);

/**
 * Erreur 429 — nombre maximal de tentatives de vérification atteint.
 */
exports.otpMaxAttemptsReachedError = (
    message = 'Nombre maximal de tentatives de vérification atteint.',
    errorCode = ERROR_CODES.OTP_MAX_ATTEMPTS_REACHED,
) => createError(message, HTTP_STATUS.TOO_MANY_REQUESTS, errorCode);
