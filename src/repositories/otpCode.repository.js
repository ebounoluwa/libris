const { prisma } = require('../../lib/prisma');

/**
 * Crée un code OTP pour un utilisateur.
 */
exports.createOtpCode = (data) =>
    prisma.otpCode.create({
        // Contient userId, codeHash, purpose et expiresAt (jamais le code en clair).
        data,
    });

/**
 * Retrouve le dernier code OTP non consommé d'un utilisateur pour un objectif donné.
 */
exports.findLatestActiveOtpCode = (userId, purpose) =>
    prisma.otpCode.findFirst({
        where: {
            userId, // portée à l'utilisateur concerné
            purpose, // ex. 'EMAIL_VERIFICATION'
            consumedAt: null, // exclut les codes déjà consommés/invalidés
        },
        orderBy: {
            // Le plus récent est le seul code actif à prendre en compte.
            createdAt: 'desc',
        },
    });

/**
 * Incrémente le nombre de tentatives échouées d'un code OTP et renvoie le nouveau compteur.
 */
exports.incrementOtpAttempts = async (id) => {
    // Renvoie directement le compteur mis à jour afin d'évaluer le quota côté helper.
    const { attempts } = await prisma.otpCode.update({
        where: { id },
        data: {
            // Incrémentation atomique évitant un aller-retour lecture/écriture.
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
        // Cible uniquement les codes encore actifs du même objectif.
        where: {
            userId,
            purpose,
            consumedAt: null,
        },
        // Une date unique marque tous ces codes comme consommés.
        data: {
            consumedAt,
        },
    });
