const Joi = require("joi");
const config = require("../config");

// Au moins 8 caractères, une minuscule, une majuscule, un chiffre et un caractère spécial.
const PASSWORD_COMPLEXITY_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;

const buildRequiredStringMessages = (label) => ({
  "any.required": `${label} est requis.`,
  "string.base": `${label} doit être une chaîne de caractères.`,
  "string.empty": `${label} est requis.`,
});

const buildEmailSchema = () =>
  Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages({
      ...buildRequiredStringMessages("L'email"),
      "string.email": "L'email doit être une adresse email valide.",
    });

const buildPasswordSchema = (label) =>
  Joi.string()
    .min(8)
    .pattern(PASSWORD_COMPLEXITY_PATTERN)
    .required()
    .messages({
      ...buildRequiredStringMessages(label),
      "string.min": `${label} doit contenir au moins 8 caractères.`,
      "string.pattern.base": `${label} doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.`,
    });

const buildRequiredStringSchema = (label) =>
  Joi.string().required().messages(buildRequiredStringMessages(label));

/** Schéma Joi du corps d'inscription (name, email, password). */
exports.authRegisterSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(2)
    .max(100)
    .required()
    .messages({
      ...buildRequiredStringMessages("Le nom"),
      "string.min": "Le nom doit contenir au moins 2 caractères.",
      "string.max": "Le nom ne peut pas dépasser 100 caractères.",
    }),

  email: buildEmailSchema(),

  password: buildPasswordSchema("Le mot de passe"),
});

/** Schéma Joi du corps de renvoi du code de vérification (email). */
exports.authResendOtpSchema = Joi.object({
  email: buildEmailSchema(),
});

/** Schéma Joi du corps de vérification d'email (email, code). */
exports.authVerifyEmailSchema = Joi.object({
  email: buildEmailSchema(),

  // Code OTP : chiffres uniquement, longueur exacte issue de OTP_CODE_LENGTH.
  code: Joi.string()
    .trim()
    .length(config.otp.codeLength)
    .pattern(/^\d+$/)
    .required()
    .messages({
      ...buildRequiredStringMessages("Le code de vérification"),
      "string.length": `Le code de vérification doit contenir ${config.otp.codeLength} chiffres.`,
      "string.pattern.base": `Le code de vérification doit contenir ${config.otp.codeLength} chiffres.`,
    }),
});

/** Schéma Joi du changement de mot de passe (mot de passe actuel + nouveau). */
exports.authChangePasswordSchema = Joi.object({
  currentPassword: buildRequiredStringSchema("Le mot de passe actuel"),

  newPassword: buildPasswordSchema("Le nouveau mot de passe"),
});

/** Schéma Joi du corps de connexion (email, password). */
exports.authLoginSchema = Joi.object({
  email: buildEmailSchema(),

  password: buildRequiredStringSchema("Le mot de passe"),
});
