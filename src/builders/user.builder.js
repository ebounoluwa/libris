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

/** Assemble le payload de création d'un jeton de réinitialisation du mot de passe. */
exports.buildPasswordResetTokenPayload = ({
  userId,
  tokenHash,
  expiresAt,
}) => ({
  userId,
  tokenHash,
  expiresAt,
});

/** Assemble le payload de réinitialisation du mot de passe et de révocation des sessions. */
exports.buildPasswordResetPayload = ({
  tokenId,
  userId,
  passwordHash,
  revokedAt,
}) => ({
  tokenId,
  userId,
  passwordHash,
  revokedAt,
});
