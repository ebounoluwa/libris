const Joi = require("joi");

const PHONE_PATTERN = /^[0-9+\s()-]{6,20}$/;

/** Messages Joi du nom d'un membre. */
const NAME_MESSAGES = {
  "any.required": "Le nom est requis.",
  "string.base": "Le nom doit être une chaîne de caractères.",
  "string.empty": "Le nom est requis.",
  "string.min": "Le nom doit contenir au moins 2 caractères.",
  "string.max": "Le nom ne peut pas dépasser 100 caractères.",
};

/** Messages Joi de l'email d'un membre. */
const EMAIL_MESSAGES = {
  "any.required": "L'email est requis.",
  "string.base": "L'email doit être une chaîne de caractères.",
  "string.empty": "L'email est requis.",
  "string.email": "L'email doit être une adresse email valide.",
};

/** Messages Joi du téléphone d'un membre. */
const PHONE_MESSAGES = {
  "string.base": "Le téléphone doit être une chaîne de caractères.",
  "string.empty": "Le téléphone ne peut pas être vide.",
  "string.pattern.base":
    "Le téléphone doit contenir 6 à 20 caractères : chiffres, +, espaces, tirets ou parenthèses.",
};

/** Messages Joi du statut d'un membre. */
const STATUS_MESSAGES = {
  "any.required": "Le statut est requis.",
  "any.only": "Le statut doit être ACTIVE ou SUSPENDED.",
  "string.base": "Le statut doit être une chaîne de caractères.",
  "string.empty": "Le statut est requis.",
};

/** Schéma Joi de base d'un email normalisé (trim + minuscule). */
const emailBaseSchema = Joi.string()
  .trim()
  .lowercase()
  .email()
  .messages(EMAIL_MESSAGES);

/** Schéma Joi de base d'un nom de membre. */
const nameBaseSchema = Joi.string()
  .trim()
  .min(2)
  .max(100)
  .messages(NAME_MESSAGES);

/** Schéma Joi de base d'un téléphone (6 à 20 caractères autorisés). */
const phoneBaseSchema = Joi.string()
  .trim()
  .pattern(PHONE_PATTERN)
  .messages(PHONE_MESSAGES);

/** Schéma Joi du corps de création d'un membre. */
exports.memberCreateSchema = Joi.object({
  name: nameBaseSchema.required(),
  email: emailBaseSchema.required(),
  phone: phoneBaseSchema.optional(),
});

/** Schéma Joi du corps de mise à jour partielle d'un membre. */
exports.memberUpdateSchema = Joi.object({
  name: nameBaseSchema,
  email: emailBaseSchema,
  phone: phoneBaseSchema.allow(null),
})
  .min(1)
  .messages({
    "object.min": "Au moins un champ doit être fourni pour la mise à jour.",
  });

/** Schéma Joi du corps de changement de statut d'un membre. */
exports.memberStatusSchema = Joi.object({
  status: Joi.string()
    .valid("ACTIVE", "SUSPENDED")
    .required()
    .messages(STATUS_MESSAGES),
});

/** Schéma Joi des paramètres de liste des membres. */
exports.memberListQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    "number.base": "La page doit être un nombre.",
    "number.integer": "La page doit être un entier.",
    "number.min": "La page doit être supérieure ou égale à 1.",
  }),
  limit: Joi.number().integer().min(1).max(100).default(20).messages({
    "number.base": "La limite doit être un nombre.",
    "number.integer": "La limite doit être un entier.",
    "number.min": "La limite doit être supérieure ou égale à 1.",
    "number.max": "La limite ne peut pas dépasser 100.",
  }),
  search: Joi.string().trim().allow("").messages({
    "string.base": "La recherche doit être une chaîne de caractères.",
  }),
  status: Joi.string().valid("ACTIVE", "SUSPENDED").messages({
    "any.only": "Le statut doit être ACTIVE ou SUSPENDED.",
    "string.base": "Le statut doit être une chaîne de caractères.",
  }),
});

/** Schéma Joi de l'identifiant UUID d'un membre. */
exports.memberIdSchema = Joi.object({
  id: Joi.string().guid({ version: "uuidv4" }).required().messages({
    "any.required": "L'identifiant du membre est requis.",
    "string.base":
      "L'identifiant du membre doit être une chaîne de caractères.",
    "string.empty": "L'identifiant du membre est requis.",
    "string.guid": "L'identifiant du membre doit être un UUID valide.",
  }),
});
