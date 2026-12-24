const express = require("express");

const middlewares = require("../middlewares");
const validators = require("../validators");
const controllers = require("../controllers");

const router = express.Router();

// Chaque route suit le même pipeline : rate limiter → validation Joi → contrôleur.

/** Déclare POST /auth/register et le branche sur le contrôleur auth. */
router.post(
  "/register",
  middlewares.authOtpRateLimiter,
  middlewares.validate(validators.authRegisterSchema),
  controllers.registerUser,
);

/** Déclare POST /auth/verify-email et le branche sur le contrôleur auth. */
router.post(
  "/verify-email",
  middlewares.authOtpRateLimiter,
  middlewares.validate(validators.authVerifyEmailSchema),
  controllers.verifyEmail,
);

/** Déclare POST /auth/resend-otp et le branche sur le contrôleur auth. */
router.post(
  "/resend-otp",
  middlewares.authOtpRateLimiter,
  middlewares.validate(validators.authResendOtpSchema),
  controllers.resendOtp,
);

/** Déclare POST /auth/login et le branche sur le contrôleur auth. */
router.post(
  "/login",
  middlewares.authOtpRateLimiter,
  middlewares.validate(validators.authLoginSchema),
  controllers.login,
);

/** Déclare GET /auth/me pour l'utilisateur authentifié et sa session active. */
router.get(
  "/me",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  controllers.getCurrentUser,
);

/** Déclare POST /auth/change-password pour un utilisateur authentifié. */
router.post(
  "/change-password",
  middlewares.authOtpRateLimiter,
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.validate(validators.authChangePasswordSchema),
  controllers.changePassword,
);

/** Déclare POST /auth/forgot-password (demande générique de réinitialisation). */
router.post(
  "/forgot-password",
  middlewares.authOtpRateLimiter,
  middlewares.validate(validators.authForgotPasswordSchema),
  controllers.forgotPassword,
);

/** Déclare POST /auth/verify-reset-code (vérification OTP puis émission du reset token). */
router.post(
  "/verify-reset-code",
  middlewares.authOtpRateLimiter,
  middlewares.validate(validators.authVerifyResetCodeSchema),
  controllers.verifyResetCode,
);

/** Déclare POST /auth/reset-password (réinitialisation via un reset token vérifié). */
router.post(
  "/reset-password",
  middlewares.authOtpRateLimiter,
  middlewares.validate(validators.authResetPasswordSchema),
  controllers.resetPassword,
);

/** Déclare POST /auth/refresh (cookie refresh) et le branche sur le contrôleur auth. */
router.post("/refresh", middlewares.authOtpRateLimiter, controllers.refresh);

/** Déclare POST /auth/logout (access token ou cookie refresh valide). */
router.post("/logout", controllers.logout);

module.exports = router;
