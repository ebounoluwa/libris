const services = require('../services');
const { HTTP_STATUS } = require('../constants');

/** Adaptation HTTP de l'inscription : lit la requête, appelle le service, répond. */
exports.registerUser = async (req, res) => {
    // Le corps a déjà été validé et normalisé par le middleware Joi.
    const user = await services.registerUser(req.body);

    // Enveloppe standard 201 : l'utilisateur public ne contient jamais passwordHash.
    return res.status(HTTP_STATUS.CREATED).json({
        success: true,
        statusCode: HTTP_STATUS.CREATED,
        message: 'Utilisateur créé avec succès.',
        data: user,
    });
};

/** Adaptation HTTP de la vérification d'email : lit la requête, appelle le service, répond. */
exports.verifyEmail = async (req, res) => {
    // Retourne l'utilisateur public avec emailVerified: true si le code est valide.
    const user = await services.verifyEmail(req.body);

    return res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        message: 'Adresse email vérifiée avec succès.',
        data: user,
    });
};

/** Adaptation HTTP du renvoi de code : répond de façon générique sans révéler le compte. */
exports.resendOtp = async (req, res) => {
    // Attend le traitement éventuel (invalidation + nouvel envoi) sans exposer le résultat.
    await services.resendOtp(req.body);

    // Réponse identique pour un email inconnu, déjà vérifié ou non vérifié (anti-énumération).
    return res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        message: 'Si un compte non vérifié existe pour cette adresse, un nouveau code de vérification a été envoyé.',
        data: null,
    });
};
