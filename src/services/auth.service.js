const repositories = require('../repositories');
const helpers = require('../helpers');
const views = require('../views');
const notifications = require('./notifications');

/** Enchaîne l'inscription, la création du code de vérification puis son envoi par email. */
exports.registerUser = async (data) => {
    const payload = await helpers.prepareRegistration(data);
    const user = await repositories.createUser(payload, views.USER_PUBLIC_VIEW);

    const { code, expiresInMinutes } = await helpers.createEmailVerificationCode({ user });

    await notifications.notifyEmailVerificationCode({ user, code, expiresInMinutes });

    return user;
};

/** Enchaîne la validation du code OTP puis la vérification de l'email de l'utilisateur. */
exports.verifyEmail = async (data) => {
    const payload = await helpers.prepareEmailVerification(data);

    return repositories.verifyUserEmailWithOtp(payload, views.USER_PUBLIC_VIEW);
};

/** Enchaîne la régénération du code de vérification puis son envoi éventuel par email. */
exports.resendOtp = async (data) => {
    const verification = await helpers.recreateEmailVerificationCode(data);

    await notifications.notifyEmailVerificationCode(verification);
};
