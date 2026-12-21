const errors = require('../errors');
const helpers = require('../helpers');

/**
 * Exige un access token valide et attache l'utilisateur courant à `req.user`.
 */
exports.authenticate = async (req, res, next) => {
    try {
        const token = helpers.extractBearerToken(req.headers?.authorization);

        if (!token) {
            return next(errors.unauthorizedError());
        }

        const user = await helpers.resolveUserFromAccessToken(token);

        req.user = {
            id: user.id,
            email: user.email,
            role: user.role,
            tokenVersion: user.tokenVersion,
        };

        next();
    } catch (error) {
        next(error);
    }
};

/**
 * Factory d'autorisation : n'autorise que les rôles fournis après `authenticate`.
 */
exports.authorize =
    (...roles) =>
    (req, res, next) => {
        if (!req.user) {
            return next(errors.unauthorizedError());
        }

        if (!roles.includes(req.user.role)) {
            return next(errors.forbiddenError());
        }

        return next();
    };
