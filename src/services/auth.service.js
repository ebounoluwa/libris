const repositories = require("../repositories");
const helpers = require("../helpers");
const utils = require("../utils");
const rules = require("../rules/auth.rules");
const views = require("../views");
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

/** Vérifie les identifiants puis émet une nouvelle session. */
exports.loginUser = async ({ email, password }) => {
  const user = await repositories.findUserByEmail(email, views.USER_AUTH_VIEW);

  await rules.ensureCredentialsValid(user, password);
  rules.ensureEmailVerified(user);

  return helpers.issueSession(user);
};

/** Charge la projection publique de l'utilisateur courant ou refuse la session. */
exports.getCurrentUser = async (userId, tokenVersion) => {
  const user = await repositories.findUserById(userId, {
    ...views.USER_PUBLIC_VIEW,
    tokenVersion: true,
  });

  rules.ensureUserExists(user);
  rules.ensureTokenVersionMatches(user, tokenVersion);

  const { tokenVersion: _version, ...publicUser } = user;
  return publicUser;
};

/** Vérifie le refresh token puis émet une nouvelle paire de jetons. */
exports.refreshSession = async (refreshToken) => {
  const payload = utils.verifyRefreshToken(refreshToken);
  const user = await repositories.findUserById(
    payload.userId,
    views.USER_AUTH_VIEW,
  );

  rules.ensureUserExists(user);
  rules.ensureTokenVersionMatches(user, payload.tokenVersion);

  return helpers.issueSession(user);
};

/** Révoque toutes les sessions de l'utilisateur en incrémentant sa version de jetons. */
exports.logoutUser = async ({ accessToken, refreshToken }) => {
  const user = await helpers.resolveLogoutUser({ accessToken, refreshToken });

  await repositories.incrementTokenVersion(user.id);
};
