const errors = require('../errors');

/**
 * Middleware 404 : aucune route ne correspond à la requête.
 */
exports.notFound = (req, res, next) => {
    // Transmet l'erreur au gestionnaire central avec le code dédié ROUTE_NOT_FOUND.
    next(errors.resourceNotFoundError('La ressource demandée est introuvable.', errors.ERROR_CODES.ROUTE_NOT_FOUND));
};
