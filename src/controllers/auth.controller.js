const services = require('../services');
const utils = require('../utils');
const { HTTP_STATUS } = require('../constants');

/** Adaptation HTTP de l'inscription : lit la requête, appelle le service, répond. */
exports.registerUser = async (req, res) => {
    // Le corps a déjà été validé et normalisé par le middleware Joi.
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

/** Adaptation HTTP du renvoi de code : répond de façon générique sans révéler le compte. */
exports.resendOtp = async (req, res) => {
    // Le résultat n'est pas exposé : la réponse reste identique pour tous les emails.
    await services.resendOtp(req.body);

    return res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        message: 'Si un compte non vérifié existe pour cette adresse, un nouveau code de vérification a été envoyé.',
        data: null,
    });
};

/** Adaptation HTTP de la connexion : pose le cookie refresh et renvoie l'access token. */
exports.login = async (req, res) => {
    const { accessToken, refreshToken, user } = await services.loginUser(req.body);
    utils.setRefreshCookie(res, refreshToken);

    return res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        message: 'Connexion réussie.',
        data: {
            accessToken,
            user,
        },
    });
};

/** Adaptation HTTP du profil courant : renvoie la projection publique de l'utilisateur. */
exports.getCurrentUser = async (req, res) => {
    const user = await services.getCurrentUser(req.user.id);

    return res.status(HTTP_STATUS.OK).json({
        success: true,
        statusCode: HTTP_STATUS.OK,
        message: 'Profil récupéré avec succès.',
        data: user,
    });
};
