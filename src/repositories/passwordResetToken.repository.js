const { prisma } = require("../../lib/prisma");

/**
 * Crée un jeton de réinitialisation du mot de passe (hash uniquement).
 */
exports.createPasswordResetToken = (data) =>
  prisma.passwordResetToken.create({
    data,
  });

/**
 * Recherche un jeton de réinitialisation par son hash SHA-256.
 */
exports.findPasswordResetTokenByHash = (tokenHash) =>
  prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

/**
 * Invalide tous les jetons de réinitialisation actifs d'un utilisateur.
 */
exports.invalidatePasswordResetTokens = (userId, usedAt) =>
  prisma.passwordResetToken.updateMany({
    where: { userId, usedAt: null },
    data: { usedAt },
  });

/**
 * Consomme un code OTP, invalide les anciens jetons de réinitialisation puis crée le
 * nouveau jeton dans une transaction.
 */
exports.consumeOtpAndCreatePasswordResetToken = ({
  otpCodeId,
  consumedAt,
  token,
}) =>
  prisma.$transaction(async (transaction) => {
    await transaction.otpCode.update({
      where: { id: otpCodeId },
      data: { consumedAt },
    });

    await transaction.passwordResetToken.updateMany({
      where: { userId: token.userId, usedAt: null },
      data: { usedAt: consumedAt },
    });

    return transaction.passwordResetToken.create({
      data: token,
    });
  });
