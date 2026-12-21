const errors = require('../errors');

/**
 * Middleware de validation Joi.
 *
 * Valide et transforme `req[source]` (body, params ou query) selon le schéma
 * fourni. En cas d'échec, l'erreur est confiée au middleware de gestion des
 * erreurs via `next` : ce middleware ne construit pas la réponse lui-même.
 */
module.exports =
    (schema, source = 'body') =>
    (req, res, next) => {
        const { error, value } = schema.validate(req[source], {
            // Applique les conversions Joi (ex. trim/lowercase, chaînes numériques).
            convert: true,
            // S'arrête à la première erreur pour renvoyer un message ciblé.
            abortEarly: true,
            // Conserve les champs inconnus au lieu de les supprimer silencieusement.
            stripUnknown: false,
        });

        if (error) {
            // Transforme l'échec Joi en AppError 400 VALIDATION_ERROR.
            return next(errors.validationError(error.details[0].message));
        }

        if (source === 'query') {
            // Express 5 : req.query est un getter re-parsé à chaque accès.
            // On fige la valeur validée sur la requête.
            Object.defineProperty(req, 'query', {
                value,
                writable: true,
                configurable: true,
            });
        } else {
            // Remplace le corps/params par la version validée et normalisée.
            req[source] = value;
        }

        return next();
    };
