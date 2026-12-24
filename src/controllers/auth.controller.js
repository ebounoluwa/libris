const services = require("../services");
const utils = require("../utils");
const config = require("../config");
const { HTTP_STATUS } = require("../constants");

/** Adaptation HTTP de l'inscription : lit la requête, appelle le service, répond. */
exports.registerUser = async (req, res) => {
  // Le corps a déjà été validé et normalisé par le middleware Joi.
  const user = await services.registerUser(req.body);

  return res.status(HTTP_STATUS.CREATED).json({
    success: true,
    statusCode: HTTP_STATUS.CREATED,
    message: "Utilisateur créé avec succès.",
    data: user,
  });
};

/** Adaptation HTTP de la vérification d'email : lit la requête, appelle le service, répond. */
exports.verifyEmail = async (req, res) => {
  const user = await services.verifyEmail(req.body);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Adresse email vérifiée avec succès.",
    data: user,
  });
};

/** Adaptation HTTP de la demande de mot de passe oublié : réponse générique. */
exports.forgotPassword = async (req, res) => {
  await services.forgotPassword(req.body);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message:
      "Si un compte existe pour cette adresse, un email de réinitialisation a été envoyé.",
    data: null,
  });
};

/** Adaptation HTTP de la vérification du code de réinitialisation : renvoie le jeton. */
exports.verifyResetCode = async (req, res) => {
  const { resetToken } = await services.verifyResetCode(req.body);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Code de réinitialisation vérifié.",
    data: { resetToken },
  });
};

/** Adaptation HTTP de la réinitialisation : efface le cookie refresh et répond 200. */
exports.resetPassword = async (req, res) => {
  await services.resetPassword(req.body);
  utils.clearRefreshCookie(res);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message:
      "Mot de passe réinitialisé avec succès. Veuillez vous reconnecter.",
    data: null,
  });
};

/** Adaptation HTTP du changement de mot de passe : met à jour puis efface le cookie refresh. */
exports.changePassword = async (req, res) => {
  await services.changePassword({
    userId: req.user.userId,
    ...req.body,
  });
  utils.clearRefreshCookie(res);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Mot de passe modifié avec succès. Veuillez vous reconnecter.",
    data: null,
  });
};

/** Adaptation HTTP du renvoi de code : répond de façon générique sans révéler le compte. */
exports.resendOtp = async (req, res) => {
  // Le résultat n'est pas exposé : la réponse reste identique pour tous les emails.
  await services.resendOtp(req.body);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message:
      "Si un compte non vérifié existe pour cette adresse, un nouveau code de vérification a été envoyé.",
    data: null,
  });
};

/** Adaptation HTTP de la connexion : pose le cookie refresh et renvoie l'access token. */
exports.login = async (req, res) => {
  const { accessToken, refreshToken, user } = await services.loginUser(
    req.body,
  );
  utils.setRefreshCookie(res, refreshToken);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Connexion réussie.",
    data: {
      accessToken,
      user,
    },
  });
};

/** Adaptation HTTP du profil courant : renvoie l'utilisateur public chargé par les middlewares. */
exports.getCurrentUser = async (req, res) =>
  res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Profil récupéré avec succès.",
    data: req.currentUser,
  });

/** Adaptation HTTP du rafraîchissement : lit le cookie et émet uniquement un nouvel access token. */
exports.refresh = async (req, res) => {
  const refreshToken = req.cookies?.[config.jwt.refreshCookieName];
  const { accessToken, user } = await services.refreshSession(refreshToken);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Session rafraîchie avec succès.",
    data: {
      accessToken,
      user,
    },
  });
};

const extractBearerToken = (authorization) => {
  if (!authorization || !authorization.startsWith("Bearer ")) {
    return null;
  }

  return authorization.slice("Bearer ".length).trim() || null;
};

/** Adaptation HTTP de la déconnexion : révoque la session courante, efface le cookie et répond 204. */
exports.logout = async (req, res) => {
  const accessToken = extractBearerToken(req.headers?.authorization);
  const refreshToken = req.cookies?.[config.jwt.refreshCookieName];

  await services.logoutUser({ accessToken, refreshToken });
  utils.clearRefreshCookie(res);

  return res.status(HTTP_STATUS.NO_CONTENT).end();
};
