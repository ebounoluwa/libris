const repositories = require("../repositories");
const utils = require("../utils");
const rules = require("../rules");
const builders = require("../builders");
const views = require("../views");
const errors = require("../errors");
const config = require("../config");
const { OTP_PURPOSE } = require("../constants");

/** Prépare l'inscription : vérifie l'email, hache le mot de passe et assemble le payload. */
exports.prepareRegistration = async ({ name, email, password }) => {
  const existingUser = await repositories.findUserByEmail(
    email,
    views.USER_PUBLIC_VIEW,
  );
  rules.ensureEmailAvailable(existingUser);

  const passwordHash = await utils.hashPassword(password);

  return builders.buildUserCreatePayload({ name, email, passwordHash });
};

/**
 * Vérifie le mot de passe actuel, hache le nouveau puis assemble le payload de mise à jour
 * et de révocation des sessions.
 */
exports.preparePasswordChange = async ({
  userId,
  currentPassword,
  newPassword,
}) => {
  const user = await repositories.findUserById(userId, views.USER_AUTH_VIEW);
  rules.ensureUserExists(user);

  await rules.ensureCurrentPasswordMatches(user, currentPassword);
  rules.ensurePasswordChanged(currentPassword, newPassword);

  const passwordHash = await utils.hashPassword(newPassword);

  return builders.buildPasswordChangePayload({
    userId: user.id,
    passwordHash,
    revokedAt: new Date(),
  });
};

/**
 * Génère, hache et persiste un code OTP pour l'utilisateur et l'objectif donnés.
 */
const createOtpCode = async ({ user, purpose }) => {
  // Le code en clair reste en mémoire ; seul son hash est stocké en base.
  const code = utils.generateOtpCode(config.otp.codeLength);
  const codeHash = await utils.hashOtpCode(code);
  const expiresAt = utils.addMinutes(new Date(), config.otp.ttlMinutes);

  const payload = builders.buildOtpCodeCreatePayload({
    userId: user.id,
    codeHash,
    purpose,
    expiresAt,
  });

  await repositories.createOtpCode(payload);

  return {
    code,
    expiresInMinutes: config.otp.ttlMinutes,
  };
};

/**
 * Génère, hache et persiste un code de vérification email pour l'utilisateur.
 */
exports.createEmailVerificationCode = ({ user }) =>
  createOtpCode({ user, purpose: OTP_PURPOSE.EMAIL_VERIFICATION });

/**
 * Génère, hache et persiste un code de réinitialisation du mot de passe.
 */
exports.createPasswordResetCode = ({ user }) =>
  createOtpCode({ user, purpose: OTP_PURPOSE.PASSWORD_RESET });

/**
 * Prépare une demande de mot de passe oublié : invalide les anciens codes et jetons,
 * puis génère un nouveau code OTP si l'utilisateur existe. Renvoie null sinon.
 */
exports.preparePasswordResetRequest = async ({ email }) => {
  const user = await repositories.findUserByEmail(
    email,
    views.USER_PUBLIC_VIEW,
  );

  if (!user) {
    return null;
  }

  const now = new Date();
  await repositories.invalidateOtpCodes(
    user.id,
    OTP_PURPOSE.PASSWORD_RESET,
    now,
  );
  await repositories.invalidatePasswordResetTokens(user.id, now);

  const resetCode = await exports.createPasswordResetCode({ user });

  return { user, ...resetCode };
};

/**
 * Valide le code OTP de réinitialisation et prépare le jeton opaque à usage unique.
 */
exports.preparePasswordResetVerification = async ({ email, code }) => {
  const now = new Date();
  const user = await repositories.findUserByEmail(
    email,
    views.USER_PUBLIC_VIEW,
  );
  rules.ensurePasswordResetUserExists(user);

  const otpCode = await repositories.findLatestActiveOtpCode(
    user.id,
    OTP_PURPOSE.PASSWORD_RESET,
  );

  rules.ensureOtpUsable(otpCode, config.otp.maxAttempts);
  rules.ensureOtpNotExpired(otpCode, now);

  const isCodeValid = await utils.verifyOtpCode(code, otpCode.codeHash);

  if (!isCodeValid) {
    const attempts = await repositories.incrementOtpAttempts(otpCode.id);
    rules.ensureOtpAttemptsRemaining(attempts, config.otp.maxAttempts);
    rules.ensureOtpCodeMatches(isCodeValid);
  }

  const resetToken = utils.generateResetToken();
  const tokenHash = utils.hashInSha(resetToken);
  const expiresAt = utils.addMinutes(now, config.passwordReset.tokenTtlMinutes);
  const token = builders.buildPasswordResetTokenPayload({
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  return {
    otpCodeId: otpCode.id,
    consumedAt: now,
    token,
    resetToken,
  };
};

/**
 * Vérifie un jeton de réinitialisation, hache le nouveau mot de passe et assemble le
 * payload de réinitialisation.
 */
exports.preparePasswordReset = async ({ resetToken, newPassword }) => {
  const now = new Date();
  const tokenHash = utils.hashInSha(resetToken);
  const token = await repositories.findPasswordResetTokenByHash(tokenHash);

  rules.ensurePasswordResetTokenUsable(token, now);

  const passwordHash = await utils.hashPassword(newPassword);

  return builders.buildPasswordResetPayload({
    tokenId: token.id,
    userId: token.userId,
    passwordHash,
    revokedAt: now,
  });
};

/**
 * Valide le code de vérification d'un email et prépare la consommation du code et la
 * vérification de l'utilisateur.
 */
exports.prepareEmailVerification = async ({ email, code }) => {
  const now = new Date();
  const user = await repositories.findUserByEmail(
    email,
    views.USER_PUBLIC_VIEW,
  );
  rules.ensureUserExists(user, "Utilisateur introuvable.");

  const otpCode = await repositories.findLatestActiveOtpCode(
    user.id,
    OTP_PURPOSE.EMAIL_VERIFICATION,
  );

  rules.ensureOtpUsable(otpCode, config.otp.maxAttempts);
  rules.ensureOtpNotExpired(otpCode, now);

  const isCodeValid = await utils.verifyOtpCode(code, otpCode.codeHash);

  if (!isCodeValid) {
    // Chaque code erroné consomme une tentative avant de contrôler le quota.
    const attempts = await repositories.incrementOtpAttempts(otpCode.id);

    rules.ensureOtpAttemptsRemaining(attempts, config.otp.maxAttempts);
    rules.ensureOtpCodeMatches(isCodeValid);
  }

  return builders.buildEmailVerificationPayload({
    otpCodeId: otpCode.id,
    userId: user.id,
    consumedAt: now,
  });
};

/**
 * Invalide les anciens codes puis régénère un code de vérification email pour un compte
 * non vérifié ; renvoie `null` si le compte n'existe pas ou est déjà vérifié.
 */
exports.recreateEmailVerificationCode = async ({ email }) => {
  const user = await repositories.findUserByEmail(
    email,
    views.USER_PUBLIC_VIEW,
  );

  if (!user || user.emailVerified) {
    return null;
  }

  // Un seul code actif : les précédents sont invalidés avant d'en créer un nouveau.
  await repositories.invalidateOtpCodes(
    user.id,
    OTP_PURPOSE.EMAIL_VERIFICATION,
    new Date(),
  );
  const verification = await exports.createEmailVerificationCode({ user });

  return { user, ...verification };
};

const toPublicUser = (user) => {
  const { passwordHash, tokenVersion, ...publicUser } = user;

  return publicUser;
};

/**
 * Crée une session persistée pour l'utilisateur et renvoie son identifiant en clair.
 */
exports.createSession = async (userId) => {
  const sessionId = utils.generateUuid();
  const sessionIdHash = utils.hashInSha(sessionId);
  const expiresAt = utils.addDuration(new Date(), config.session.expiresIn);

  const payload = builders.buildSessionData({
    sessionIdHash,
    userId,
    expiresAt,
  });

  await repositories.createUserSession(payload);

  return sessionId;
};

/**
 * Émet une paire de jetons pour la session et prépare l'utilisateur public.
 */
exports.issueSession = (user, sessionId) => {
  const { accessToken, refreshToken } = utils.generateAuthTokens(
    user,
    sessionId,
  );

  return {
    accessToken,
    refreshToken,
    user: toPublicUser(user),
  };
};

/**
 * Émet uniquement un access token pour une session existante et prépare l'utilisateur public.
 */
exports.issueAccessToken = (user, sessionId) => {
  const accessToken = utils.generateAccessToken(user, sessionId);

  return {
    accessToken,
    user: toPublicUser(user),
  };
};

/**
 * Retrouve une session par son identifiant en clair et vérifie qu'elle est active.
 */
exports.findActiveSession = async (sessionId) => {
  const sessionIdHash =
    typeof sessionId === "string" ? utils.hashInSha(sessionId) : null;
  const userSession = sessionIdHash
    ? await repositories.findSessionBySessionId(sessionIdHash)
    : null;

  rules.ensureSessionExists(userSession);
  rules.ensureSessionIsValid(userSession);

  return userSession;
};

const resolveTokenSession = async (verifier, token) => {
  let payload = null;

  if (token) {
    try {
      payload = verifier(token);
    } catch {
      payload = null;
    }
  }

  rules.ensureTokenValid(payload);

  const user = await repositories.findUserById(
    payload.userId,
    views.USER_SESSION_VIEW,
  );
  rules.ensureUserExists(user);
  rules.ensureTokenVersionMatches(user, payload.tokenVersion);

  return exports.findActiveSession(payload.sessionId);
};

/**
 * Résout la session active associée à l'access token ou, à défaut, au refresh token.
 */
exports.resolveLogoutUser = async ({ accessToken, refreshToken }) => {
  if (accessToken) {
    try {
      return await resolveTokenSession(utils.verifyAccessToken, accessToken);
    } catch (error) {
      if (!(error instanceof errors.AppError)) {
        throw error;
      }
    }
  }

  if (refreshToken) {
    try {
      return await resolveTokenSession(utils.verifyRefreshToken, refreshToken);
    } catch (error) {
      if (!(error instanceof errors.AppError)) {
        throw error;
      }
    }
  }

  throw errors.unauthorizedError();
};
