const Joi = require("joi");
const config = require("../config");
const constants = require("../constants");

// Au moins 8 caractères, une minuscule, une majuscule, un chiffre et un caractère spécial.
const PASSWORD_COMPLEXITY_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;

/** Schéma Joi du corps d'inscription (name, email, password). */
exports.authRegisterSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(2)
    .max(100)
    .required()
    .messages({ ...constants.NAME_MESSAGES }),

  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages({ ...constants.EMAIL_MESSAGES }),

  password: Joi.string()
    .min(8)
    .pattern(PASSWORD_COMPLEXITY_PATTERN)
    .required()
    .messages({ ...constants.PASSWORD_MESSAGES }),
});

/** Schéma Joi du corps de renvoi du code de vérification (email). */
exports.authResendOtpSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages({ ...constants.EMAIL_MESSAGES }),
});

/** Schéma Joi du corps de vérification d'email (email, code). */
exports.authVerifyEmailSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages({ ...constants.EMAIL_MESSAGES }),

  // Code OTP : chiffres uniquement, longueur exacte issue de OTP_CODE_LENGTH.
  code: Joi.string()
    .trim()
    .length(config.otp.codeLength)
    .pattern(/^\d+$/)
    .required()
    .messages({
      "any.required": "Le code de vérification est requis.",
      "string.base":
        "Le code de vérification doit être une chaîne de caractères.",
      "string.empty": "Le code de vérification est requis.",
      "string.length": `Le code de vérification doit contenir ${config.otp.codeLength} chiffres.`,
      "string.pattern.base": `Le code de vérification doit contenir ${config.otp.codeLength} chiffres.`,
    }),
});

/** Schéma Joi du changement de mot de passe (mot de passe actuel + nouveau). */
exports.authChangePasswordSchema = Joi.object({
  currentPassword: Joi.string()
    .required()
    .messages({ ...constants.CURRENT_PASSWORD_MESSAGES }),

  newPassword: Joi.string()
    .min(8)
    .pattern(PASSWORD_COMPLEXITY_PATTERN)
    .required()
    .messages({ ...constants.NEW_PASSWORD_MESSAGES }),
});

/** Schéma Joi du corps de connexion (email, password). */
exports.authLoginSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages({ ...constants.EMAIL_MESSAGES }),

  password: Joi.string()
    .required()
    .messages({ ...constants.PASSWORD_REQUIRED_MESSAGES }),
});

/** Schéma Joi du corps de demande de réinitialisation (email). */
exports.authForgotPasswordSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages({ ...constants.EMAIL_MESSAGES }),
});

/** Schéma Joi du corps de vérification du code de réinitialisation (email, code). */
exports.authVerifyResetCodeSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages({ ...constants.EMAIL_MESSAGES }),

  code: Joi.string()
    .trim()
    .length(config.otp.codeLength)
    .pattern(/^\d+$/)
    .required()
    .messages({
      ...constants.RESET_CODE_MESSAGES,
      "string.length": `Le code de réinitialisation doit contenir ${config.otp.codeLength} chiffres.`,
      "string.pattern.base": `Le code de réinitialisation doit contenir ${config.otp.codeLength} chiffres.`,
    }),
});

/** Schéma Joi du corps de réinitialisation du mot de passe (reset token, nouveau mot de passe). */
exports.authResetPasswordSchema = Joi.object({
  resetToken: Joi.string()
    .trim()
    .required()
    .messages({ ...constants.RESET_TOKEN_MESSAGES }),

  newPassword: Joi.string()
    .min(8)
    .pattern(PASSWORD_COMPLEXITY_PATTERN)
    .required()
    .messages({ ...constants.NEW_PASSWORD_MESSAGES }),
});
