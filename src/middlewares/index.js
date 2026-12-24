/**
 * Réexporte tous les middlewares de l'application.
 */

const errorHandlerMiddleware = require("./errorHandler.middleware");
const errorNormalizerMiddleware = require("./errorNormalizer.middleware");
const authMiddleware = require("./auth.middleware");
const userMiddleware = require("./user.middleware");
const sessionMiddleware = require("./session.middleware");
const notFoundMiddleware = require("./notFound.middleware");
const joiMiddleware = require("./joi.middleware");
const rateLimitMiddleware = require("./rateLimit.middleware");
const staffMiddleware = require("./staff.middleware");

module.exports = {
  ...errorHandlerMiddleware,
  ...errorNormalizerMiddleware,
  ...authMiddleware,
  ...userMiddleware,
  ...sessionMiddleware,
  ...notFoundMiddleware,
  ...rateLimitMiddleware,
  ...staffMiddleware,
  validate: joiMiddleware,
};
