const { prisma } = require("../../lib/prisma");

/**
 * Enregistre une session utilisateur.
 */
exports.createUserSession = (data) =>
  prisma.userSession.create({
    data,
  });

/**
 * Recherche une session utilisateur par le hash de son identifiant.
 */
exports.findSessionBySessionId = (sessionIdHash) =>
  prisma.userSession.findUnique({
    where: {
      sessionIdHash,
    },
  });

/**
 * Met à jour une session utilisateur identifiée par le hash de son identifiant.
 */
exports.updateUserSession = (sessionIdHash, data) =>
  prisma.userSession.update({
    where: {
      sessionIdHash,
    },
    data,
  });
