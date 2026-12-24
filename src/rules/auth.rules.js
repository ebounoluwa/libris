const errors = require("../errors");
const utils = require("../utils");

/**
 * Règles métier du domaine auth.
 *
 * Chaque règle vérifie une condition métier et lève une erreur AppError si elle n'est pas respectée.
 * Les règles sont appelées par les helpers et services pour valider l'état du système.
 */

/** Lève une erreur si l'email est déjà utilisé. */
exports.ensureEmailAvailable = (existingUser) => {
  if (existingUser) {
    throw errors.emailAlreadyExistsError();
  }
};

/**
 * Lève une erreur si l'adresse email de l'utilisateur n'a pas encore été vérifiée.
 */
exports.ensureEmailVerified = (user) => {
  if (!user?.emailVerified) {
    throw errors.emailNotVerifiedError();
  }
};

/**
 * Lève une erreur si l'utilisateur est inconnu ou si le mot de passe ne correspond pas.
 */
exports.ensureCredentialsValid = async (user, password) => {
  const isPasswordValid = user
    ? await utils.verifyPassword(user.passwordHash, password)
    : false;
  if (!user || !isPasswordValid) {
    throw errors.invalidCredentialsError();
  }
};

/**
 * Lève une erreur si le mot de passe actuel ne correspond pas au hash stocké.
 */
exports.ensureCurrentPasswordMatches = async (user, currentPassword) => {
  const isPasswordValid = user
    ? await utils.verifyPassword(user.passwordHash, currentPassword)
    : false;
  if (!isPasswordValid) {
    throw errors.invalidCurrentPasswordError();
  }
};

/**
 * Lève une erreur si le nouveau mot de passe est identique à l'actuel.
 */
exports.ensurePasswordChanged = (currentPassword, newPassword) => {
  if (currentPassword === newPassword) {
    throw errors.passwordUnchangedError();
  }
};

/**
 * Lève une erreur si le jeton n'a pas pu être décodé et validé.
 */
exports.ensureTokenValid = (tokenPayload) => {
  if (!tokenPayload) {
    throw errors.unauthorizedError();
  }
};

/**
 * Lève une erreur si la version de jetons de l'utilisateur ne correspond plus à celle du jeton.
 */
exports.ensureTokenVersionMatches = (user, tokenVersion) => {
  if (!user || user.tokenVersion !== tokenVersion) {
    throw errors.tokenVersionMismatchError();
  }
};

/**
 * Lève une erreur si l'utilisateur attendu est introuvable.
 */
exports.ensureUserExists = (user, message = "Utilisateur introuvable.") => {
  if (!user) {
    throw errors.unauthorizedError(message);
  }
};

/**
 * Lève une erreur si la session utilisateur est introuvable.
 */
exports.ensureSessionExists = (userSession) => {
  if (!userSession) {
    throw errors.sessionNotFoundError();
  }
};

/**
 * Lève une erreur si la session utilisateur est expirée ou révoquée.
 */
exports.ensureSessionIsValid = (userSession) => {
  const now = new Date();

  if (
    !userSession.expiresAt ||
    userSession.expiresAt.getTime() <= now.getTime()
  ) {
    throw errors.sessionExpiredError();
  }

  if (userSession.revokedAt !== null) {
    throw errors.sessionRevokedError();
  }
};

/**
 * Lève une erreur si le code OTP est absent, déjà consommé ou sans tentative restante.
 */
exports.ensureOtpUsable = (otpCode, maxAttempts) => {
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
exports.ensureOtpNotExpired = (otpCode, now) => {
  if (otpCode.expiresAt.getTime() <= now.getTime()) {
    throw errors.otpExpiredError();
  }
};

/**
 * Lève une erreur si le nombre maximal de tentatives de vérification est atteint.
 */
exports.ensureOtpAttemptsRemaining = (attempts, maxAttempts) => {
  if (attempts >= maxAttempts) {
    throw errors.otpMaxAttemptsReachedError();
  }
};

/**
 * Lève une erreur si le code OTP fourni ne correspond pas au hash stocké.
 */
exports.ensureOtpCodeMatches = (isCodeValid) => {
  if (!isCodeValid) {
    throw errors.invalidOtpError(undefined, undefined, {
      requiresNewCode: false,
    });
  }
};

/**
 * Lève une erreur générique si aucun utilisateur ne correspond à l'email fourni
 * lors de la vérification d'un code de réinitialisation.
 */
exports.ensurePasswordResetUserExists = (user) => {
  if (!user) {
    throw errors.invalidOtpError();
  }
};

/**
 * Lève une erreur si le jeton de réinitialisation est absent, déjà utilisé ou expiré.
 */
exports.ensurePasswordResetTokenUsable = (token, now = new Date()) => {
  if (
    !token ||
    !token.expiresAt ||
    token.expiresAt.getTime() <= now.getTime() ||
    Boolean(token.usedAt)
  ) {
    throw errors.invalidPasswordResetTokenError();
  }
};

/**
 * Lève une erreur si la transaction de réinitialisation n'a pas pu consommer le jeton.
 */
exports.ensurePasswordResetCompleted = (user) => {
  if (!user) {
    throw errors.invalidPasswordResetTokenError();
  }
};
