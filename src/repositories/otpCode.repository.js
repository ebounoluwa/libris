const { prisma } = require('../../lib/prisma');

/**
 * Crée un code OTP pour un utilisateur.
 */
exports.createOtpCode = (data) =>
    prisma.otpCode.create({
        data,
    });

/**
 * Retrouve le dernier code OTP non consommé d'un utilisateur pour un objectif donné.
 */
exports.findLatestActiveOtpCode = (userId, purpose) =>
    prisma.otpCode.findFirst({
        where: {
            userId,
            purpose,
            consumedAt: null,
        },
        orderBy: {
            createdAt: 'desc',
        },
    });

/**
 * Incrémente le nombre de tentatives échouées d'un code OTP et renvoie le nouveau compteur.
 */
exports.incrementOtpAttempts = async (id) => {
    // Incrémentation atomique : pas de lecture puis écriture séparées.
    const { attempts } = await prisma.otpCode.update({
        where: { id },
        data: {
            attempts: {
                increment: 1,
            },
        },
        select: {
            attempts: true,
        },
    });

    return attempts;
};

/**
 * Marque comme consommés tous les codes OTP actifs d'un utilisateur pour un objectif donné.
 */
exports.invalidateOtpCodes = (userId, purpose, consumedAt) =>
    prisma.otpCode.updateMany({
        where: {
            userId,
            purpose,
            consumedAt: null,
        },
        data: {
            consumedAt,
        },
    });
