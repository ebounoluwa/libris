const Joi = require('joi');
const config = require('../config');

/** Schéma Joi du corps d'inscription (name, email, password). */
exports.authRegisterSchema = Joi.object({
    // Nom affiché : nettoyé des espaces puis borné entre 2 et 100 caractères.
    name: Joi.string().trim().min(2).max(100).required().messages({
        'any.required': 'Le nom est requis.',
        'string.base': 'Le nom doit être une chaîne de caractères.',
        'string.empty': 'Le nom est requis.',
        'string.min': 'Le nom doit contenir au moins 2 caractères.',
        'string.max': 'Le nom ne peut pas dépasser 100 caractères.',
    }),

    // Email obligatoire, nettoyé et passé en minuscules pour garantir l'unicité.
    email: Joi.string().trim().lowercase().email().required().messages({
        'any.required': "L'email est requis.",
        'string.base': "L'email doit être une chaîne de caractères.",
        'string.empty': "L'email est requis.",
        'string.email': "L'email doit être une adresse email valide.",
    }),

    // Mot de passe en clair accepté uniquement à l'entrée (8 caractères minimum).
    password: Joi.string().min(8).required().messages({
        'any.required': 'Le mot de passe est requis.',
        'string.base': 'Le mot de passe doit être une chaîne de caractères.',
        'string.empty': 'Le mot de passe est requis.',
        'string.min': 'Le mot de passe doit contenir au moins 8 caractères.',
    }),
});

/** Schéma Joi du corps de renvoi du code de vérification (email). */
exports.authResendOtpSchema = Joi.object({
    // Même normalisation que l'inscription pour retrouver le compte existant.
    email: Joi.string().trim().lowercase().email().required().messages({
        'any.required': "L'email est requis.",
        'string.base': "L'email doit être une chaîne de caractères.",
        'string.empty': "L'email est requis.",
        'string.email': "L'email doit être une adresse email valide.",
    }),
});

/** Schéma Joi du corps de vérification d'email (email, code). */
exports.authVerifyEmailSchema = Joi.object({
    // Normalise l'email avant la recherche de l'utilisateur.
    email: Joi.string().trim().lowercase().email().required().messages({
        'any.required': "L'email est requis.",
        'string.base': "L'email doit être une chaîne de caractères.",
        'string.empty': "L'email est requis.",
        'string.email': "L'email doit être une adresse email valide.",
    }),

    // Code OTP : longueur exacte issue de la config et chiffres uniquement.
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
