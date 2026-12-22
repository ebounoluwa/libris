const Joi = require('joi');
const config = require('../config');

/** Schéma Joi du corps d'inscription (name, email, password). */
exports.authRegisterSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100).required().messages({
        'any.required': 'Le nom est requis.',
        'string.base': 'Le nom doit être une chaîne de caractères.',
        'string.empty': 'Le nom est requis.',
        'string.min': 'Le nom doit contenir au moins 2 caractères.',
        'string.max': 'Le nom ne peut pas dépasser 100 caractères.',
    }),

    email: Joi.string().trim().lowercase().email().required().messages({
        'any.required': "L'email est requis.",
        'string.base': "L'email doit être une chaîne de caractères.",
        'string.empty': "L'email est requis.",
        'string.email': "L'email doit être une adresse email valide.",
    }),

    password: Joi.string().min(8).required().messages({
        'any.required': 'Le mot de passe est requis.',
        'string.base': 'Le mot de passe doit être une chaîne de caractères.',
        'string.empty': 'Le mot de passe est requis.',
        'string.min': 'Le mot de passe doit contenir au moins 8 caractères.',
    }),
});

/** Schéma Joi du corps de renvoi du code de vérification (email). */
exports.authResendOtpSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required().messages({
        'any.required': "L'email est requis.",
        'string.base': "L'email doit être une chaîne de caractères.",
        'string.empty': "L'email est requis.",
        'string.email': "L'email doit être une adresse email valide.",
    }),
});

/** Schéma Joi du corps de vérification d'email (email, code). */
exports.authVerifyEmailSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required().messages({
        'any.required': "L'email est requis.",
        'string.base': "L'email doit être une chaîne de caractères.",
        'string.empty': "L'email est requis.",
        'string.email': "L'email doit être une adresse email valide.",
    }),

    // Code OTP : chiffres uniquement, longueur exacte issue de OTP_CODE_LENGTH.
    code: Joi.string()
        .trim()
        .length(config.otp.codeLength)
        .pattern(/^\d+$/)
        .required()
        .messages({
            'any.required': 'Le code de vérification est requis.',
            'string.base': 'Le code de vérification doit être une chaîne de caractères.',
            'string.empty': 'Le code de vérification est requis.',
            'string.length': `Le code de vérification doit contenir ${config.otp.codeLength} chiffres.`,
            'string.pattern.base': `Le code de vérification doit contenir ${config.otp.codeLength} chiffres.`,
        }),
});

/** Schéma Joi du corps de connexion (email, password). */
exports.authLoginSchema = Joi.object({
    email: Joi.string().trim().lowercase().email().required().messages({
        'any.required': "L'email est requis.",
        'string.base': "L'email doit être une chaîne de caractères.",
        'string.empty': "L'email est requis.",
        'string.email': "L'email doit être une adresse email valide.",
    }),

    password: Joi.string().required().messages({
        'any.required': 'Le mot de passe est requis.',
        'string.base': 'Le mot de passe doit être une chaîne de caractères.',
        'string.empty': 'Le mot de passe est requis.',
    }),
});
