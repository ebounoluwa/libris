const authMiddleware = require("./auth.middleware");
const userMiddleware = require("./user.middleware");
const sessionMiddleware = require("./session.middleware");
const { ROLE } = require("../constants");

/** Chaîne d'accès réservée au personnel authentifié avec une session active. */
exports.staffAccess = [
  authMiddleware.authenticate,
  userMiddleware.verifyUserExists,
  sessionMiddleware.verifySession,
  authMiddleware.authorize(ROLE.ADMIN, ROLE.LIBRARIAN),
];
