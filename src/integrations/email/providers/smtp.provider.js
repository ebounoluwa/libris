const nodemailer = require('nodemailer');
const { email: emailConfig } = require('../../../config');

// Transport SMTP mis en cache pour être réutilisé entre les envois.
let transporter = null;

/**
 * Crée (une seule fois) le transport SMTP à partir de la configuration.
 */
const getTransporter = () => {
    if (!transporter) {
        // Les options de connexion proviennent de la config validée au démarrage.
        transporter = nodemailer.createTransport({
            host: emailConfig.smtp.host,
            port: emailConfig.smtp.port,
            secure: emailConfig.smtp.secure,
            auth: {
                user: emailConfig.smtp.user,
                pass: emailConfig.smtp.pass,
            },
        });
    }

    return transporter;
};

/**
 * Envoie un email via un serveur SMTP.
 */
exports.sendMail = ({ from, ...mailOptions }) =>
    getTransporter().sendMail({
        // Format RFC 5322 de l'expéditeur : "Nom" <adresse>.
        from: `"${from.name}" <${from.email}>`,
        // Transmet to, subject et html sans les re-déclarer.
        ...mailOptions,
    });
