/** Assemble le payload de création d'un code OTP. */
exports.buildOtpCodeCreatePayload = ({ userId, codeHash, purpose, expiresAt }) => ({
    // Le repository ne reçoit que le hash et les métadonnées, jamais le code en clair.
    userId,
    codeHash,
    purpose,
    expiresAt,
});
