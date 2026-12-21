const { email: emailConfig } = require('../../config');
const providers = require('./providers');

/**
 * Crée une façade d'envoi pour le provider fourni.
 */
exports.createMailer = (provider) => async (to, subject, html) => {
    try {
        // Tous les providers reçoivent le même format d'arguments.
        await provider.sendMail({
            from: {
                name: emailConfig.senderName,
                email: emailConfig.from,
            },
            to,
            subject,
            html,
        });

        // Succès signalé sous forme booléenne au notifier.
        return true;
    } catch (error) {
        // Un incident d'envoi est journalisé mais ne doit pas faire échouer la requête HTTP.
        console.error("Échec de l'envoi de l'email", error);

        return false;
    }
};

// Sélectionne l'implémentation (smtp, brevo ou fake en test) au chargement du module.
const provider = providers[emailConfig.provider];

if (!provider) {
    throw new Error(`Provider email inconnu : "${emailConfig.provider}"`);
}

/**
 * Envoie un email avec le provider configuré.
 */
exports.sendEmail = exports.createMailer(provider);
