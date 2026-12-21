const { prisma } = require('../../lib/prisma');

/**
 * Recherche un utilisateur par son email, avec la projection fournie.
 */
exports.findUserByEmail = (email, views) =>
    prisma.user.findUnique({
        // L'email est unique et déjà normalisé (trim + minuscules) par Joi.
        where: { email },
        // Limite les colonnes lues aux champs de la vue demandée.
        select: views,
    });

/**
 * Crée un utilisateur, avec la projection fournie.
 */
exports.createUser = (data, views) =>
    prisma.user.create({
        // Payload préparé par le helper (passwordHash jamais en clair).
        data,
        // Ne renvoie pas passwordHash ni les autres champs hors vue.
        select: views,
    });

/**
 * Consomme un code OTP et marque l'email de l'utilisateur comme vérifié dans une transaction.
 */
exports.verifyUserEmailWithOtp = ({ otpCodeId, userId, consumedAt }, views) =>
    prisma.$transaction(async (transaction) => {
        // Première écriture : le code est daté comme consommé.
        await transaction.otpCode.update({
            where: { id: otpCodeId },
            data: { consumedAt },
        });

        // Deuxième écriture : le compte est marqué vérifié et renvoyé en vue publique.
        return transaction.user.update({
            where: { id: userId },
            data: { emailVerified: true },
            select: views,
        });
    });
