/** Assemble le payload de création d'un utilisateur. */
exports.buildUserCreatePayload = ({ name, email, passwordHash }) => ({
    // N'expose que les colonnes attendues par Prisma ; le mot de passe clair est écarté.
    name,
    email,
    passwordHash,
});

/** Assemble le payload de validation de l'email (consommation du code + vérification). */
exports.buildEmailVerificationPayload = ({ otpCodeId, userId, consumedAt }) => ({
    // Identifiants et horodatage utilisés par la transaction du repository.
    otpCodeId,
    userId,
    consumedAt,
});
