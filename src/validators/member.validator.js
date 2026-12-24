const Joi = require("joi");
const {
  MEMBER_STATUS,
  EMAIL_MESSAGES,
  NAME_MESSAGES,
  PAGE_MESSAGES,
  LIMIT_MESSAGES,
  PARTIAL_UPDATE_MESSAGES,
  MEMBER_STATUS_ONLY_MESSAGE,
  MEMBER_STATUS_MESSAGES,
  MEMBER_PHONE_MESSAGES,
} = require("../constants");

const PHONE_PATTERN = /^[0-9+\s()-]{6,20}$/;
const MEMBER_STATUS_VALUES = Object.values(MEMBER_STATUS);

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
  .messages(MEMBER_PHONE_MESSAGES);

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
  .messages(PARTIAL_UPDATE_MESSAGES);

/** Schéma Joi du corps de changement de statut d'un membre. */
exports.memberStatusSchema = Joi.object({
  status: Joi.string()
    .valid(...MEMBER_STATUS_VALUES)
    .required()
    .messages(MEMBER_STATUS_MESSAGES),
});

/** Schéma Joi des paramètres de liste des membres. */
exports.memberListQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages(PAGE_MESSAGES),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20)
    .messages(LIMIT_MESSAGES),
  search: Joi.string().trim().allow("").messages({
    "string.base": "La recherche doit être une chaîne de caractères.",
  }),
  status: Joi.string()
    .valid(...MEMBER_STATUS_VALUES)
    .messages({
      "any.only": MEMBER_STATUS_ONLY_MESSAGE,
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
