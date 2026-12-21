const jwt = require('jsonwebtoken');
const config = require('../config');

/**
 * Génère un access token signé (type 'access') à partir de l'utilisateur.
 */
exports.generateAccessToken = (user) =>
    jwt.sign(
        {
            // Identifie l'utilisateur et invalide les jetons après changement de tokenVersion.
            userId: user.id,
            tokenVersion: user.tokenVersion,
            // Distingue un access token d'un refresh token lors de la vérification.
            type: 'access',
        },
        // Secret dédié aux access tokens (validé à 32 caractères minimum).
        config.jwt.accessSecret,
        {
            // Durée de vie issue de JWT_ACCESS_EXPIRES_IN (15m par défaut).
            expiresIn: config.jwt.accessExpiresIn,
        },
    );

/**
 * Génère la paire access + refresh à partir de l'utilisateur.
 * L'access est délégué à `generateAccessToken` ; le refresh est signé ici (type 'refresh').
 */
exports.generateAuthTokens = (user) => ({
    accessToken: exports.generateAccessToken(user),
    refreshToken: jwt.sign(
        {
            // Même identité et version pour révoquer les deux jetons ensemble.
            userId: user.id,
            tokenVersion: user.tokenVersion,
            // Marqueur empêchant d'utiliser ce jeton comme access token.
            type: 'refresh',
        },
        // Secret séparé pour limiter l'impact en cas de fuite d'un secret.
        config.jwt.refreshSecret,
        {
            // Durée de vie plus longue issue de JWT_REFRESH_EXPIRES_IN (7d par défaut).
            expiresIn: config.jwt.refreshExpiresIn,
        },
    ),
});
