const { emailVerificationCode, sendEmail } = require('../../integrations');

/**
 * Envoie à l'utilisateur son code de vérification d'adresse email ; ne fait rien si
 * aucun compte en attente de vérification n'est fourni.
 */
exports.notifyEmailVerificationCode = async (verification) => {
    if (!verification?.user || !verification.code) {
        return false;
    }

    const { user, code, expiresInMinutes } = verification;
    const html = emailVerificationCode({
        name: user.name,
        code,
        expiresInMinutes,
    });

    return sendEmail(user.email, 'Votre code de vérification', html);
};
