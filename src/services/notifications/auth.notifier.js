const {
  emailVerificationCode,
  passwordResetCode,
  sendEmail,
} = require("../../integrations");

/**
 * Envoie à l'utilisateur son code de vérification d'adresse email ; ne fait rien si
 * aucun compte en attente de vérification n'est fourni.
 */
exports.notifyEmailVerificationCode = async (verification) => {
  // resend-otp renvoie null pour un compte inconnu ou déjà vérifié.
  if (!verification?.user || !verification.code) {
    return false;
  }

  const { user, code, expiresInMinutes } = verification;
  const html = emailVerificationCode({
    name: user.name,
    code,
    expiresInMinutes,
  });

  // Un échec d'envoi renvoie false sans lever d'erreur.
  return sendEmail(user.email, "Votre code de vérification", html);
};

/**
 * Envoie à l'utilisateur son code de réinitialisation de mot de passe ; ne fait rien
 * si aucun compte correspondant n'a été trouvé.
 */
exports.notifyPasswordResetCode = async (resetRequest) => {
  if (!resetRequest?.user || !resetRequest.code) {
    return false;
  }

  const { user, code, expiresInMinutes } = resetRequest;
  const html = passwordResetCode({
    name: user.name,
    code,
    expiresInMinutes,
  });

  // Un échec d'envoi renvoie false sans lever d'erreur.
  return sendEmail(user.email, "Réinitialisation de votre mot de passe", html);
};
