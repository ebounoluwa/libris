const repositories = require("../repositories");
const helpers = require("../helpers");
const utils = require("../utils");
const rules = require("../rules");
const views = require("../views");
const builders = require("../builders");
const notifications = require("./notifications");

/** Enchaîne l'inscription, la création du code de vérification puis son envoi par email. */
exports.registerUser = async (data) => {
  const payload = await helpers.prepareRegistration(data);
  const user = await repositories.createUser(payload, views.USER_PUBLIC_VIEW);

  // Le code en clair sert uniquement à l'email ; seul son hash est persisté.
  const { code, expiresInMinutes } = await helpers.createEmailVerificationCode({
    user,
  });

  // Un échec d'envoi est journalisé par le mailer sans annuler l'inscription.
  await notifications.notifyEmailVerificationCode({
    user,
    code,
    expiresInMinutes,
  });

  return user;
};

/** Enchaîne la validation du code OTP puis la vérification de l'email de l'utilisateur. */
exports.verifyEmail = async (data) => {
  const payload = await helpers.prepareEmailVerification(data);

  // Transaction atomique : le code est consommé et l'email est marqué vérifié.
  return repositories.verifyUserEmailWithOtp(payload, views.USER_PUBLIC_VIEW);
};

/** Enchaîne la régénération du code de vérification puis son envoi éventuel par email. */
exports.resendOtp = async (data) => {
  const verification = await helpers.recreateEmailVerificationCode(data);

  // Le notifier ignore null (email inconnu ou compte déjà vérifié).
  await notifications.notifyEmailVerificationCode(verification);
};

/** Prépare l'envoi d'un code de réinitialisation si l'utilisateur existe. */
exports.forgotPassword = async (data) => {
  const resetRequest = await helpers.preparePasswordResetRequest(data);

  // Le notifier ignore null (email inconnu) pour préserver l'anti-énumération.
  await notifications.notifyPasswordResetCode(resetRequest);
};

/** Vérifie le code de réinitialisation puis crée le jeton opaque à usage unique. */
exports.verifyResetCode = async (data) => {
  const payload = await helpers.preparePasswordResetVerification(data);

  await repositories.consumeOtpAndCreatePasswordResetToken(payload);

  return { resetToken: payload.resetToken };
};

/** Vérifie le jeton de réinitialisation puis remplace le mot de passe et révoque les sessions. */
exports.resetPassword = async (data) => {
  const payload = await helpers.preparePasswordReset(data);
  const user = await repositories.resetUserPasswordWithToken(
    payload,
    views.USER_PUBLIC_VIEW,
  );

  rules.ensurePasswordResetCompleted(user);
};

/** Vérifie le mot de passe actuel puis remplace le hash et révoque les sessions. */
exports.changePassword = async ({ userId, currentPassword, newPassword }) => {
  const payload = await helpers.preparePasswordChange({
    userId,
    currentPassword,
    newPassword,
  });

  await repositories.updateUserPasswordAndRevokeSessions(
    payload,
    views.USER_PUBLIC_VIEW,
  );
};

/** Vérifie les identifiants, crée une session puis émet les jetons associés. */
exports.loginUser = async ({ email, password }) => {
  const user = await repositories.findUserByEmail(email, views.USER_AUTH_VIEW);

  await rules.ensureCredentialsValid(user, password);
  rules.ensureEmailVerified(user);

  const sessionId = await helpers.createSession(user.id);

  return helpers.issueSession(user, sessionId);
};

/** Vérifie le refresh token et sa session puis émet uniquement un nouvel access token. */
exports.refreshSession = async (refreshToken) => {
  const payload = utils.verifyRefreshToken(refreshToken);
  const user = await repositories.findUserById(
    payload.userId,
    views.USER_SESSION_VIEW,
  );

  rules.ensureUserExists(user);
  rules.ensureTokenVersionMatches(user, payload.tokenVersion);
  await helpers.findActiveSession(payload.sessionId);

  return helpers.issueAccessToken(user, payload.sessionId);
};

/** Révoque la session courante associée à l'access token ou au refresh token. */
exports.logoutUser = async ({ accessToken, refreshToken }) => {
  const session = await helpers.resolveLogoutUser({
    accessToken,
    refreshToken,
  });

  await repositories.updateUserSession(
    session.sessionIdHash,
    builders.buildSessionRevokedData(),
  );
};
