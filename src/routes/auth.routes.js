const express = require('express');

const middlewares = require('../middlewares');
const validators = require('../validators');
const controllers = require('../controllers');

const router = express.Router();

/** Déclare POST /auth/register et le branche sur le contrôleur auth. */
router.post(
    '/register',
    middlewares.authOtpRateLimiter, // quota par IP partagé par les routes publiques d'auth
    middlewares.validate(validators.authRegisterSchema), // valide et normalise le corps
    controllers.registerUser, // adaptation HTTP vers le service
);

/** Déclare POST /auth/verify-email et le branche sur le contrôleur auth. */
router.post(
    '/verify-email',
    middlewares.authOtpRateLimiter, // freine les tentatives de devinette du code OTP
    middlewares.validate(validators.authVerifyEmailSchema), // vérifie email et format du code
    controllers.verifyEmail, // adaptation HTTP vers le service
);

/** Déclare POST /auth/resend-otp et le branche sur le contrôleur auth. */
router.post(
    '/resend-otp',
    middlewares.authOtpRateLimiter, // limite les demandes répétées de renvoi
    middlewares.validate(validators.authResendOtpSchema), // vérifie et normalise l'email
    controllers.resendOtp, // adaptation HTTP vers le service
);

module.exports = router;
