/** Assemble le payload de création d'un utilisateur. */
exports.buildUserCreatePayload = ({ name, email, passwordHash }) => ({
  name,
  email,
  passwordHash,
});

/** Assemble le payload de changement de mot de passe et de révocation des sessions. */
exports.buildPasswordChangePayload = ({ userId, passwordHash, revokedAt }) => ({
  userId,
  passwordHash,
  revokedAt,
});

/** Assemble le payload de validation de l'email (consommation du code + vérification). */
exports.buildEmailVerificationPayload = ({
  otpCodeId,
  userId,
  consumedAt,
}) => ({
  otpCodeId,
  userId,
  consumedAt,
});
