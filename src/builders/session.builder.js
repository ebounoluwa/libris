/** Assemble le payload de création d'une session utilisateur. */
exports.buildSessionData = ({ sessionIdHash, userId, expiresAt }) => ({
  sessionIdHash,
  userId,
  expiresAt,
});

/** Assemble le payload de révocation d'une session utilisateur. */
exports.buildSessionRevokedData = () => ({
  revokedAt: new Date(),
});
