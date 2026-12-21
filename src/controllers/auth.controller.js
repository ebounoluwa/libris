const services = require('../services');
const { HTTP_STATUS } = require('../constants');

/** Adaptation HTTP de l'inscription : lit la requête, appelle le service, répond. */
exports.registerUser = async (req, res) => {
    const user = await services.registerUser(req.body);

    return res.status(HTTP_STATUS.CREATED).json({
        success: true,
        statusCode: HTTP_STATUS.CREATED,
        message: 'Utilisateur créé avec succès.',
        data: user,
    });
};

/** Adaptation HTTP de la vérification d'email : lit la requête, appelle le service, répond. */
exports.verifyEmail = async (req, res) => {
    const user = await services.verifyEmail(req.body);

    return res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        message: 'Adresse email vérifiée avec succès.',
        data: user,
    });
};
