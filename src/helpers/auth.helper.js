const repositories = require('../repositories');
const utils = require('../utils');
const rules = require('../rules');
const builders = require('../builders');
const views = require('../views');
const config = require('../config');

/** Prépare l'inscription : vérifie l'email, hache le mot de passe et assemble le payload. */
exports.prepareRegistration = async ({ name, email, password }) => {
    // Recherche un éventuel compte portant déjà cet email.
    const existingUser = await repositories.findUserByEmail(email, views.USER_PUBLIC_VIEW);
    // Lève EMAIL_ALREADY_EXISTS (409) si l'adresse est déjà prise.
    rules.assertEmailAvailable(existingUser);

    // Hache le mot de passe avec argon2 : seul le hash sera persisté.
    const passwordHash = await utils.hash(password);

    // Assemble les seuls champs autorisés pour la création en base.
    return builders.buildUserCreatePayload({ name, email, passwordHash });
};

/**
 * Génère, hache et persiste un code de vérification email pour l'utilisateur.
 */
exports.createEmailVerificationCode = async ({ user }) => {
    // Code numérique aléatoire en clair, destiné uniquement à l'email.
    const code = utils.generateOtpCode(config.otp.codeLength);
    // Empreinte argon2 stockée en base à la place du code en clair.
    const codeHash = await utils.hashOtpCode(code);
    // Date limite de validité calculée à partir de la TTL configurée.
    const expiresAt = utils.addMinutes(new Date(), config.otp.ttlMinutes);

    // Payload Prisma du modèle OtpCode avec l'objectif fonctionnel attendu.
    const payload = builders.buildOtpCodeCreatePayload({
        userId: user.id,
        codeHash,
        purpose: 'EMAIL_VERIFICATION',
        expiresAt,
    });

    // Persiste le code haché ; le code en clair ne quitte jamais la mémoire du processus.
    await repositories.createOtpCode(payload);

    // Retourne le code clair et la durée pour alimenter le template d'email.
    return {
        code,
        expiresInMinutes: config.otp.ttlMinutes,
    };
};

/**
 * Valide le code de vérification d'un email et prépare la consommation du code et la
 * vérification de l'utilisateur.
 */
exports.prepareEmailVerification = async ({ email, code }) => {
    // Date de référence commune pour tester l'expiration et dater la consommation.
    const now = new Date();
    const user = await repositories.findUserByEmail(email, views.USER_PUBLIC_VIEW);
    // Charge uniquement le dernier code actif de l'utilisateur s'il existe.
    const otpCode = user ? await repositories.findLatestActiveOtpCode(user.id, 'EMAIL_VERIFICATION') : null;

    // Refuse un code absent/consommé et le quota de tentatives déjà atteint.
    rules.assertOtpUsable(otpCode, config.otp.maxAttempts);
    // Refuse un code dont expiresAt est dans le passé.
    rules.assertOtpNotExpired(otpCode, now);

    // Compare le code en clair au hash argon2 stocké.
    const isCodeValid = await utils.verifyOtpCode(code, otpCode.codeHash);

    if (!isCodeValid) {
        // Chaque code erroné consomme une tentative avant de contrôler le quota.
        const attempts = await repositories.incrementOtpAttempts(otpCode.id);
        // Au-delà du maximum, renvoie 429 OTP_MAX_ATTEMPTS_REACHED.
        rules.assertOtpAttemptsRemaining(attempts, config.otp.maxAttempts);
        // Sinon, signale un code invalide (400 INVALID_OTP).
        rules.assertOtpCodeMatches(isCodeValid);
    }

    // Prépare les données de la transaction de succès (code à consommer + utilisateur).
    return builders.buildEmailVerificationPayload({
        otpCodeId: otpCode.id,
        userId: user.id,
        consumedAt: now,
    });
};

/**
 * Invalide les anciens codes puis régénère un code de vérification email pour un compte
 * non vérifié ; renvoie `null` si le compte n'existe pas ou est déjà vérifié.
 */
exports.recreateEmailVerificationCode = async ({ email }) => {
    // Recherche le compte ciblé par l'email normalisé.
    const user = await repositories.findUserByEmail(email, views.USER_PUBLIC_VIEW);

    // Aucun nouvel envoi si le compte est inconnu ou s'il est déjà vérifié.
    if (!user || user.emailVerified) {
        return null;
    }

    // Marque tous les anciens codes actifs comme consommés pour n'en garder qu'un seul valide.
    await repositories.invalidateOtpCodes(user.id, 'EMAIL_VERIFICATION', new Date());
    // Génère et persiste un nouveau code haché pour ce compte.
    const verification = await exports.createEmailVerificationCode({ user });

    // Associe l'utilisateur au code pour permettre au notifier de construire l'email.
    return { user, ...verification };
};
