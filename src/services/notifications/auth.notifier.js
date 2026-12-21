const { emailVerificationCode, sendEmail } = require('../../integrations');

/**
 * Envoie à l'utilisateur son code de vérification d'adresse email ; ne fait rien si
 * aucun compte en attente de vérification n'est fourni.
 */
exports.notifyEmailVerificationCode = async (verification) => {
    // resend-otp renvoie null quand le compte est inconnu ou déjà vérifié : aucun envoi.
    if (!verification?.user || !verification.code) {
        return false;
    }

    // Déstructure uniquement les données utiles au rendu de l'email.
    const { user, code, expiresInMinutes } = verification;
    // Construit le HTML (nom, code et durée de validité échappés dans le template).
    const html = emailVerificationCode({
        name: user.name,
        code,
        expiresInMinutes,
    });

    // Délègue l'envoi au mailer configuré ; un échec renvoie false sans lever d'erreur.
    return sendEmail(user.email, 'Votre code de vérification', html);
};
