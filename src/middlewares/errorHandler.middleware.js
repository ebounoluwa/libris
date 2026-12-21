const config = require('../config');
const { normalizeError } = require('./errorNormalizer.middleware');
const errors = require('../errors');

/**
 * Middleware centralisé de gestion des erreurs.
 *
 * Seule cette frontière HTTP traduit une erreur applicative en réponse HTTP.
 * Le format de réponse reste identique pour toutes les erreurs.
 */
exports.errorHandler = (err, req, res, next) => {
    // Si la réponse a déjà commencé, Express doit reprendre la main pour couper la connexion.
    if (res.headersSent) {
        return next(err);
    }

    // En développement, journalise le détail des erreurs non prévues (bugs).
    if (config.nodeEnv === 'development' && !err.isOperational) {
        console.error('Error:', err);
    }

    // Convertit les erreurs techniques (Prisma, JWT…) en AppError homogène.
    const error = normalizeError(err);

    // Enveloppe JSON commune, sans exposer la pile ni les champs internes en production.
    const response = {
        success: false,
        statusCode: error.statusCode || 500,
        message: error.message || 'Erreur serveur interne.',
        data: null,
    };

    if (config.nodeEnv === 'development') {
        // Informations de diagnostic ajoutées uniquement en dehors de la production.
        response.debug = {
            code: error.errorCode || errors.ERROR_CODES.SERVER_ERROR,
            timestamp: new Date().toISOString(),
            path: req.originalUrl,
            stack: error.stack,
        };
    }

    return res.status(response.statusCode).json(response);
};
