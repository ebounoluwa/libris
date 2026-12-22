const { prisma } = require('../../lib/prisma');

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
