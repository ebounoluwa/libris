const repositories = require('../repositories');
const helpers = require('../helpers');
const views = require('../views');
const notifications = require('./notifications');

/** Enchaîne l'inscription, la création du code de vérification puis son envoi par email. */
exports.registerUser = async (data) => {
    // Vérifie l'unicité de l'email, hache le mot de passe et assemble le payload.
    const payload = await helpers.prepareRegistration(data);

    // Crée l'utilisateur en base et ne renvoie que les champs de la vue publique.
    const user = await repositories.createUser(payload, views.USER_PUBLIC_VIEW);

    // Génère et persiste un code haché ; le code en clair reste en mémoire pour l'email.
    const { code, expiresInMinutes } = await helpers.createEmailVerificationCode({ user });

    // L'envoi email est tenté après la création ; un échec est journalisé sans annuler le compte.
    await notifications.notifyEmailVerificationCode({ user, code, expiresInMinutes });

    return user;
};

/** Enchaîne la validation du code OTP puis la vérification de l'email de l'utilisateur. */
exports.verifyEmail = async (data) => {
    // Vérifie le code (tentatives, expiration, hash) et prépare la consommation.
    const payload = await helpers.prepareEmailVerification(data);

    // Transaction atomique : consomme le code puis marque emailVerified à true.
    return repositories.verifyUserEmailWithOtp(payload, views.USER_PUBLIC_VIEW);
};

/** Enchaîne la régénération du code de vérification puis son envoi éventuel par email. */
exports.resendOtp = async (data) => {
    // Renvoie null pour un compte inconnu/vérifié ; sinon invalide et recrée un code.
    const verification = await helpers.recreateEmailVerificationCode(data);

    // Le notifier ignore null et n'envoie donc rien pour les comptes non concernés.
    await notifications.notifyEmailVerificationCode(verification);
};
