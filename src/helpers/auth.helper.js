const repositories = require("../repositories");
const utils = require("../utils");
const rules = require("../rules/auth.rules");
const builders = require("../builders");
const views = require("../views");
const errors = require("../errors");
const config = require("../config");

/** Prépare l'inscription : vérifie l'email, hache le mot de passe et assemble le payload. */
exports.prepareRegistration = async ({ name, email, password }) => {
  const existingUser = await repositories.findUserByEmail(
    email,
    views.USER_PUBLIC_VIEW,
  );
  rules.ensureEmailAvailable(existingUser);

  const passwordHash = await utils.hash(password);

  return builders.buildUserCreatePayload({ name, email, passwordHash });
};

/**
 * Génère, hache et persiste un code de vérification email pour l'utilisateur.
 */
exports.createEmailVerificationCode = async ({ user }) => {
  // Le code en clair reste en mémoire ; seul son hash est stocké en base.
  const code = utils.generateOtpCode(config.otp.codeLength);
  const codeHash = await utils.hashOtpCode(code);
  const expiresAt = utils.addMinutes(new Date(), config.otp.ttlMinutes);

  const payload = builders.buildOtpCodeCreatePayload({
    userId: user.id,
    codeHash,
    purpose: "EMAIL_VERIFICATION",
    expiresAt,
  });

  await repositories.createOtpCode(payload);

  return {
    code,
    expiresInMinutes: config.otp.ttlMinutes,
  };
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
    "EMAIL_VERIFICATION",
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
    "EMAIL_VERIFICATION",
    new Date(),
  );
  const verification = await exports.createEmailVerificationCode({ user });

  return { user, ...verification };
};

/**
 * Émet une paire de jetons et prépare l'utilisateur public à renvoyer au client.
 */
exports.issueSession = (user) => {
  const { accessToken, refreshToken } = utils.generateAuthTokens(user);
  const { passwordHash, tokenVersion, ...publicUser } = user;

  return {
    accessToken,
    refreshToken,
    user: publicUser,
  };
};

const resolveTokenUser = async (verifier, token) => {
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
    views.USER_AUTH_VIEW,
  );
  rules.ensureUserExists(user);
  rules.ensureTokenVersionMatches(user, payload.tokenVersion);

  return user;
};

/**
 * Résout l'utilisateur d'une déconnexion depuis l'access token ou, à défaut, le refresh token.
 */
exports.resolveLogoutUser = async ({ accessToken, refreshToken }) => {
  if (accessToken) {
    try {
      return await resolveTokenUser(utils.verifyAccessToken, accessToken);
    } catch (error) {
      if (!(error instanceof errors.AppError)) {
        throw error;
      }
    }
  }

  if (refreshToken) {
    try {
      return await resolveTokenUser(utils.verifyRefreshToken, refreshToken);
    } catch (error) {
      if (!(error instanceof errors.AppError)) {
        throw error;
      }
    }
  }

  throw errors.unauthorizedError();
};
