const { rateLimit } = require('express-rate-limit');

const config = require('../config');
const errors = require('../errors');

/**
 * Crée un middleware de limitation de débit par IP qui transmet une AppError 429.
 */
exports.createRateLimiter = ({ windowMs, limit }) =>
    rateLimit({
        windowMs,
        limit,
        // En-têtes normalisés draft-8 (RateLimit / RateLimit-Policy) uniquement.
        standardHeaders: 'draft-8',
        legacyHeaders: false,
        // Délègue au gestionnaire central qui formate la réponse 429.
        handler: (req, res, next) => next(errors.tooManyRequestsError()),
    });

/**
 * Limiteur partagé des routes publiques d'authentification (inscription, OTP, connexion, rafraîchissement).
 */
exports.authOtpRateLimiter = exports.createRateLimiter({
    windowMs: config.rateLimit.windowMinutes * 60 * 1000,
    limit: config.rateLimit.authMax,
});
