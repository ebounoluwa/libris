const repositories = require('../repositories');
const utils = require('../utils');
const rules = require('../rules');
const builders = require('../builders');
const views = require('../views');
const errors = require('../errors');
const config = require('../config');

/** Prépare l'inscription : vérifie l'email, hache le mot de passe et assemble le payload. */
exports.prepareRegistration = async ({ name, email, password }) => {
    const existingUser = await repositories.findUserByEmail(email, views.USER_PUBLIC_VIEW);
    rules.assertEmailAvailable(existingUser);

    const passwordHash = await utils.hash(password);

    return builders.buildUserCreatePayload({ name, email, passwordHash });
};

/**
 * Génère, hache et persiste un code de vérification email pour l'utilisateur.
 */
exports.createEmailVerificationCode = async ({ user }) => {
    // Le code en clair reste en mémoire ; seul son hash est stocké en base.
    const code = utils.generateOtpCode(config.otp.codeLength);
    const codeHash = await utils.hashOtpCode(code);
    const expiresAt = utils.addMinutes(new Date(), config.otp.ttlMinutes);

    const payload = builders.buildOtpCodeCreatePayload({
        userId: user.id,
        codeHash,
        purpose: 'EMAIL_VERIFICATION',
        expiresAt,
    });

    await repositories.createOtpCode(payload);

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
    const now = new Date();
    const user = await repositories.findUserByEmail(email, views.USER_PUBLIC_VIEW);
    const otpCode = user ? await repositories.findLatestActiveOtpCode(user.id, 'EMAIL_VERIFICATION') : null;

    rules.assertOtpUsable(otpCode, config.otp.maxAttempts);
    rules.assertOtpNotExpired(otpCode, now);

    const isCodeValid = await utils.verifyOtpCode(code, otpCode.codeHash);

    if (!isCodeValid) {
        // Chaque code erroné consomme une tentative avant de contrôler le quota.
        const attempts = await repositories.incrementOtpAttempts(otpCode.id);

        rules.assertOtpAttemptsRemaining(attempts, config.otp.maxAttempts);
        rules.assertOtpCodeMatches(isCodeValid);
    }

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
    const user = await repositories.findUserByEmail(email, views.USER_PUBLIC_VIEW);

    if (!user || user.emailVerified) {
        return null;
    }

    // Un seul code actif : les précédents sont invalidés avant d'en créer un nouveau.
    await repositories.invalidateOtpCodes(user.id, 'EMAIL_VERIFICATION', new Date());
    const verification = await exports.createEmailVerificationCode({ user });

    return { user, ...verification };
};

/**
 * Extrait le jeton Bearer d'un en-tête Authorization ; renvoie `null` si absent ou mal formé.
 */
exports.extractBearerToken = (authorization) => {
    if (typeof authorization !== 'string') {
        return null;
    }

    const [scheme, token] = authorization.trim().split(/\s+/);

    if (scheme?.toLowerCase() !== 'bearer' || !token) {
        return null;
    }

    return token;
};

/**
 * Vérifie les identifiants et l'état du compte avant d'ouvrir une session.
 * Renvoie la même erreur pour un email inconnu ou un mot de passe incorrect.
 */
exports.prepareLogin = async ({ email, password }) => {
    const user = await repositories.findUserByEmail(email, views.USER_AUTH_VIEW);
    const isPasswordValid = user ? await utils.verifyPassword(password, user.passwordHash) : false;

    if (!user || !isPasswordValid) {
        throw errors.invalidCredentialsError();
    }

    rules.assertEmailVerified(user);

    return user;
};

/**
 * Émet une paire de jetons et prépare l'utilisateur public à renvoyer au client.
 */
exports.issueSession = (user) => {
    const { accessToken, refreshToken } = utils.generateAuthTokens(user);
    const { passwordHash, tokenVersion, ...publicUser } = user;

    return {
        accessToken,
        refreshToken,
        user: publicUser,
    };
};

const verifyToken = (verifier, token) => {
    if (!token) {
        throw errors.unauthorizedError();
    }

    try {
        return verifier(token);
    } catch (error) {
        throw errors.unauthorizedError();
    }
};

const assertSessionStillValid = (user, tokenVersion) => {
    if (!user || user.tokenVersion !== tokenVersion) {
        throw errors.unauthorizedError();
    }

    return user;
};

/**
 * Vérifie un access token et charge l'utilisateur dont la version de jetons correspond.
 */
exports.resolveUserFromAccessToken = async (token) => {
    const payload = verifyToken(utils.verifyAccessToken, token);
    const user = await repositories.findUserById(payload.userId, views.USER_AUTH_VIEW);

    return assertSessionStillValid(user, payload.tokenVersion);
};

/**
 * Vérifie un refresh token et charge l'utilisateur dont la version de jetons correspond.
 */
exports.resolveUserFromRefreshToken = async (token) => {
    const payload = verifyToken(utils.verifyRefreshToken, token);
    const user = await repositories.findUserById(payload.userId, views.USER_AUTH_VIEW);

    return assertSessionStillValid(user, payload.tokenVersion);
};

/**
 * Résout l'utilisateur à déconnecter depuis un access token ou un refresh token valide.
 */
exports.resolveLogoutUser = async ({ accessToken, refreshToken }) => {
    if (accessToken) {
        try {
            return await exports.resolveUserFromAccessToken(accessToken);
        } catch (error) {
            if (!(error instanceof errors.AppError)) {
                throw error;
            }
        }
    }

    if (refreshToken) {
        try {
            return await exports.resolveUserFromRefreshToken(refreshToken);
        } catch (error) {
            if (!(error instanceof errors.AppError)) {
                throw error;
            }
        }
    }

    throw errors.unauthorizedError();
};
