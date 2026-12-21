/** Projection publique du modèle User (champs renvoyés dans les réponses). */
exports.USER_PUBLIC_VIEW = {
    // Liste blanche des colonnes exposées : passwordHash et tokenVersion sont exclus.
    id: true,
    name: true,
    email: true,
    role: true,
    emailVerified: true,
    createdAt: true,
    updatedAt: true,
};
