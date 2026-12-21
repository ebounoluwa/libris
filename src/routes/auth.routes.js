const express = require('express');

const middlewares = require('../middlewares');
const validators = require('../validators');
const controllers = require('../controllers');

const router = express.Router();

/** Déclare POST /auth/register et le branche sur le contrôleur auth. */
router.post(
    '/register',
    middlewares.authOtpRateLimiter,
    middlewares.validate(validators.authRegisterSchema),
    controllers.registerUser,
);

/** Déclare POST /auth/verify-email et le branche sur le contrôleur auth. */
router.post(
    '/verify-email',
    middlewares.authOtpRateLimiter,
    middlewares.validate(validators.authVerifyEmailSchema),
    controllers.verifyEmail,
);

/** Déclare POST /auth/resend-otp et le branche sur le contrôleur auth. */
router.post(
    '/resend-otp',
    middlewares.authOtpRateLimiter,
    middlewares.validate(validators.authResendOtpSchema),
    controllers.resendOtp,
);

module.exports = router;
