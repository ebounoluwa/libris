const errors = require("../errors");
const utils = require("../utils");

/**
 * Règles métier du domaine auth.
 *
 * Chaque règle vérifie une condition métier et lève une erreur AppError si elle n'est pas respectée.
 * Les règles sont appelées par les helpers et services pour valider l'état du système.
 */

/** Lève une erreur si l'email est déjà utilisé. */
exports.assertEmailAvailable = (existingUser) => {
  if (existingUser) {
    throw errors.emailAlreadyExistsError();
  }
};

/**
 * Lève une erreur si l'adresse email de l'utilisateur n'a pas encore été vérifiée.
 */
exports.assertEmailVerified = (user) => {
  if (!user?.emailVerified) {
    throw errors.emailNotVerifiedError();
  }
};

/**
 * Lève une erreur si l'utilisateur est inconnu ou si le mot de passe ne correspond pas.
 */
exports.assertCredentialsValid = async (user, password) => {
  const isPasswordValid = user
    ? await utils.verifyPassword(password, user.passwordHash)
    : false;
  if (!user || !isPasswordValid) {
    throw errors.invalidCredentialsError();
  }
};

/**
 * Lève une erreur si le jeton n'a pas pu être décodé et validé.
 */
exports.assertTokenValid = (tokenPayload) => {
  if (!tokenPayload) {
    throw errors.unauthorizedError();
  }
};

/**
 * Lève une erreur si la version de jetons de l'utilisateur ne correspond plus à celle du jeton.
 */
exports.assertTokenVersionMatches = (user, tokenVersion) => {
  if (!user || user.tokenVersion !== tokenVersion) {
    throw errors.unauthorizedError();
  }
};

/**
 * Lève une erreur si l'utilisateur attendu est introuvable.
 */
exports.assertUserExists = (user, message) => {
  if (!user) {
    throw errors.unauthorizedError(message);
  }
};

/**
 * Lève une erreur si le code OTP est absent, déjà consommé ou sans tentative restante.
 */
exports.assertOtpUsable = (otpCode, maxAttempts) => {
  if (!otpCode || otpCode.consumedAt) {
    throw errors.invalidOtpError();
  }
  if (otpCode.attempts >= maxAttempts) {
    throw errors.otpMaxAttemptsReachedError();
  }
};

/**
 * Lève une erreur si la date d'expiration du code OTP est atteinte ou dépassée.
 */
exports.assertOtpNotExpired = (otpCode, now) => {
  if (otpCode.expiresAt.getTime() <= now.getTime()) {
    throw errors.otpExpiredError();
  }
};

/**
 * Lève une erreur si le nombre maximal de tentatives de vérification est atteint.
 */
exports.assertOtpAttemptsRemaining = (attempts, maxAttempts) => {
  if (attempts >= maxAttempts) {
    throw errors.otpMaxAttemptsReachedError();
  }
};

/**
 * Lève une erreur si le code OTP fourni ne correspond pas au hash stocké.
 */
exports.assertOtpCodeMatches = (isCodeValid) => {
  if (!isCodeValid) {
    throw errors.invalidOtpError();
  }
};
