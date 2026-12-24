const Joi = require("joi");
const config = require("../config");

// Au moins 8 caractères, une minuscule, une majuscule, un chiffre et un caractère spécial.
const PASSWORD_COMPLEXITY_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;

const buildPasswordSchema = (label) =>
  Joi.string()
    .min(8)
    .pattern(PASSWORD_COMPLEXITY_PATTERN)
    .required()
    .messages({
      "any.required": `${label} est requis.`,
      "string.base": `${label} doit être une chaîne de caractères.`,
      "string.empty": `${label} est requis.`,
      "string.min": `${label} doit contenir au moins 8 caractères.`,
      "string.pattern.base": `${label} doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.`,
    });

/** Schéma Joi du corps d'inscription (name, email, password). */
exports.authRegisterSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    "any.required": "Le nom est requis.",
    "string.base": "Le nom doit être une chaîne de caractères.",
    "string.empty": "Le nom est requis.",
    "string.min": "Le nom doit contenir au moins 2 caractères.",
    "string.max": "Le nom ne peut pas dépasser 100 caractères.",
  }),

  email: Joi.string().trim().lowercase().email().required().messages({
    "any.required": "L'email est requis.",
    "string.base": "L'email doit être une chaîne de caractères.",
    "string.empty": "L'email est requis.",
    "string.email": "L'email doit être une adresse email valide.",
  }),

  password: buildPasswordSchema("Le mot de passe"),
});

/** Schéma Joi du corps de renvoi du code de vérification (email). */
exports.authResendOtpSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required().messages({
    "any.required": "L'email est requis.",
    "string.base": "L'email doit être une chaîne de caractères.",
    "string.empty": "L'email est requis.",
    "string.email": "L'email doit être une adresse email valide.",
  }),
});

/** Schéma Joi du corps de vérification d'email (email, code). */
exports.authVerifyEmailSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required().messages({
    "any.required": "L'email est requis.",
    "string.base": "L'email doit être une chaîne de caractères.",
    "string.empty": "L'email est requis.",
    "string.email": "L'email doit être une adresse email valide.",
  }),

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
  currentPassword: Joi.string().required().messages({
    "any.required": "Le mot de passe actuel est requis.",
    "string.base": "Le mot de passe actuel doit être une chaîne de caractères.",
    "string.empty": "Le mot de passe actuel est requis.",
  }),

  newPassword: buildPasswordSchema("Le nouveau mot de passe"),
});

/** Schéma Joi du corps de connexion (email, password). */
exports.authLoginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required().messages({
    "any.required": "L'email est requis.",
    "string.base": "L'email doit être une chaîne de caractères.",
    "string.empty": "L'email est requis.",
    "string.email": "L'email doit être une adresse email valide.",
  }),

  password: Joi.string().required().messages({
    "any.required": "Le mot de passe est requis.",
    "string.base": "Le mot de passe doit être une chaîne de caractères.",
    "string.empty": "Le mot de passe est requis.",
  }),
});
