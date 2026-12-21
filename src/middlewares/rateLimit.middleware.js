const { rateLimit } = require('express-rate-limit');

const config = require('../config');
const errors = require('../errors');

/**
 * Crée un middleware de limitation de débit par IP qui transmet une AppError 429.
 */
exports.createRateLimiter = ({ windowMs, limit }) =>
    rateLimit({
        // Fenêtre glissante exprimée en millisecondes.
        windowMs,
        // Nombre maximal de requêtes autorisées par IP sur la fenêtre.
        limit,
        // En-têtes normalisés RateLimit / RateLimit-Policy (brouillon IETF 8).
        standardHeaders: 'draft-8',
        // Désactive les anciens en-têtes X-RateLimit-*.
        legacyHeaders: false,
        // Délègue au gestionnaire central en produisant une AppError 429 (format commun).
        handler: (req, res, next) => next(errors.tooManyRequestsError()),
    });

/**
 * Limiteur partagé des routes publiques d'authentification (inscription et OTP).
 */
exports.authOtpRateLimiter = exports.createRateLimiter({
    // Conversion de la fenêtre configurée en minutes vers des millisecondes.
    windowMs: config.rateLimit.windowMinutes * 60 * 1000,
    // Quota configurable (10 par défaut, 1000 en test d'intégration).
    limit: config.rateLimit.authMax,
});
