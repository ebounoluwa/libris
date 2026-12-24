const Joi = require("joi");
const config = require("../config");

// Au moins 8 caractères, une minuscule, une majuscule, un chiffre et un caractère spécial.
const PASSWORD_COMPLEXITY_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;

// Messages partagés pour ne pas répéter les mêmes textes dans chaque schéma.
const EMAIL_MESSAGES = {
  "any.required": "L'email est requis.",
  "string.base": "L'email doit être une chaîne de caractères.",
  "string.empty": "L'email est requis.",
  "string.email": "L'email doit être une adresse email valide.",
};

const PASSWORD_REQUIRED_MESSAGES = {
  "any.required": "Le mot de passe est requis.",
  "string.base": "Le mot de passe doit être une chaîne de caractères.",
  "string.empty": "Le mot de passe est requis.",
};

const PASSWORD_MESSAGES = {
  ...PASSWORD_REQUIRED_MESSAGES,
  "string.min": "Le mot de passe doit contenir au moins 8 caractères.",
  "string.pattern.base":
    "Le mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.",
};

const NEW_PASSWORD_MESSAGES = {
  "any.required": "Le nouveau mot de passe est requis.",
  "string.base": "Le nouveau mot de passe doit être une chaîne de caractères.",
  "string.empty": "Le nouveau mot de passe est requis.",
  "string.min": "Le nouveau mot de passe doit contenir au moins 8 caractères.",
  "string.pattern.base":
    "Le nouveau mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.",
};

/** Schéma Joi du corps d'inscription (name, email, password). */
exports.authRegisterSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required().messages({
    "any.required": "Le nom est requis.",
    "string.base": "Le nom doit être une chaîne de caractères.",
    "string.empty": "Le nom est requis.",
    "string.min": "Le nom doit contenir au moins 2 caractères.",
    "string.max": "Le nom ne peut pas dépasser 100 caractères.",
  }),

  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages(EMAIL_MESSAGES),

  password: Joi.string()
    .min(8)
    .pattern(PASSWORD_COMPLEXITY_PATTERN)
    .required()
    .messages(PASSWORD_MESSAGES),
});

/** Schéma Joi du corps de renvoi du code de vérification (email). */
exports.authResendOtpSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages(EMAIL_MESSAGES),
});

/** Schéma Joi du corps de vérification d'email (email, code). */
exports.authVerifyEmailSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages(EMAIL_MESSAGES),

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

  newPassword: Joi.string()
    .min(8)
    .pattern(PASSWORD_COMPLEXITY_PATTERN)
    .required()
    .messages(NEW_PASSWORD_MESSAGES),
});

/** Schéma Joi du corps de connexion (email, password). */
exports.authLoginSchema = Joi.object({
  email: Joi.string()
    .trim()
    .lowercase()
    .email()
    .required()
    .messages(EMAIL_MESSAGES),

  password: Joi.string().required().messages(PASSWORD_REQUIRED_MESSAGES),
});
