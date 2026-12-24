const { prisma } = require("../../lib/prisma");

/**
 * Recherche un utilisateur par son email, avec la projection fournie.
 */
exports.findUserByEmail = (email, views) =>
  prisma.user.findUnique({
    where: { email },
    select: views,
  });

/**
 * Recherche un utilisateur par son identifiant, avec la projection fournie.
 */
exports.findUserById = (id, views) =>
  prisma.user.findUnique({
    where: { id },
    select: views,
  });

/**
 * Met à jour le mot de passe, incrémente la version des jetons et révoque toutes les
 * sessions actives de l'utilisateur dans une transaction.
 */
exports.updateUserPasswordAndRevokeSessions = (
  { userId, passwordHash, revokedAt },
  views,
) =>
  prisma.$transaction(async (transaction) => {
    const user = await transaction.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        tokenVersion: {
          increment: 1,
        },
      },
      select: views,
    });

    await transaction.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt },
    });

    return user;
  });

/**
 * Réinitialise le mot de passe à partir d'un jeton : consomme le jeton, met à jour le
 * mot de passe, incrémente la version des jetons et révoque toutes les sessions dans
 * une transaction. Renvoie null si le jeton a déjà été consommé.
 */
exports.resetUserPasswordWithToken = (
  { tokenId, userId, passwordHash, revokedAt },
  views,
) =>
  prisma.$transaction(async (transaction) => {
    const consumed = await transaction.passwordResetToken.updateMany({
      where: {
        id: tokenId,
        userId,
        usedAt: null,
        expiresAt: { gt: revokedAt },
      },
      data: { usedAt: revokedAt },
    });

    if (consumed.count !== 1) {
      return null;
    }

    const user = await transaction.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        tokenVersion: {
          increment: 1,
        },
      },
      select: views,
    });

    await transaction.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt },
    });

    await transaction.passwordResetToken.updateMany({
      where: { userId, usedAt: null, id: { not: tokenId } },
      data: { usedAt: revokedAt },
    });

    return user;
  });

/**
 * Incrémente la version des jetons d'un utilisateur pour révoquer ses sessions.
 */
exports.incrementTokenVersion = async (id) => {
  const { tokenVersion } = await prisma.user.update({
    where: { id },
    data: {
      tokenVersion: {
        increment: 1,
      },
    },
    select: {
      tokenVersion: true,
    },
  });

  return tokenVersion;
};

/**
 * Crée un utilisateur, avec la projection fournie.
 */
exports.createUser = (data, views) =>
  prisma.user.create({
    data,
    select: views,
  });

/**
 * Consomme un code OTP et marque l'email de l'utilisateur comme vérifié dans une transaction.
 */
exports.verifyUserEmailWithOtp = ({ otpCodeId, userId, consumedAt }, views) =>
  prisma.$transaction(async (transaction) => {
    await transaction.otpCode.update({
      where: { id: otpCodeId },
      data: { consumedAt },
    });

    // Les deux écritures réussissent ou sont annulées ensemble.
    return transaction.user.update({
      where: { id: userId },
      data: { emailVerified: true },
      select: views,
    });
  });
