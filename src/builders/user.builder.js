/** Assemble le payload de création d'un utilisateur. */
exports.buildUserCreatePayload = ({ name, email, passwordHash }) => ({
    name,
    email,
    passwordHash,
});

/** Assemble le payload de validation de l'email (consommation du code + vérification). */
exports.buildEmailVerificationPayload = ({ otpCodeId, userId, consumedAt }) => ({
    otpCodeId,
    userId,
    consumedAt,
});
