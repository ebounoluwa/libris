const Joi = require("joi");

const ISBN_PATTERN = /^(?:\d{9}[\dX]|\d{13})$/;

/** Normalise un ISBN : trim, suppression des espaces et tirets, majuscules. */
const normalizeIsbn = (value) =>
  value.trim().replace(/[\s-]/g, "").toUpperCase();

/** Schéma Joi de base d'un ISBN normalisé puis validé (ISBN-10 ou ISBN-13). */
const isbnBaseSchema = Joi.string()
  .trim()
  .custom((value) => normalizeIsbn(value))
  .pattern(ISBN_PATTERN)
  .messages({
    "string.base": "L'ISBN doit être une chaîne de caractères.",
    "string.empty": "L'ISBN est requis.",
    "string.pattern.base": "L'ISBN doit être un ISBN-10 ou ISBN-13 valide.",
  });

/** Messages Joi du titre. */
const TITLE_MESSAGES = {
  "any.required": "Le titre est requis.",
  "string.base": "Le titre doit être une chaîne de caractères.",
  "string.empty": "Le titre est requis.",
  "string.min": "Le titre doit contenir au moins 1 caractère.",
  "string.max": "Le titre ne peut pas dépasser 200 caractères.",
};

/** Messages Joi de l'auteur. */
const AUTHOR_MESSAGES = {
  "any.required": "L'auteur est requis.",
  "string.base": "L'auteur doit être une chaîne de caractères.",
  "string.empty": "L'auteur est requis.",
  "string.min": "L'auteur doit contenir au moins 1 caractère.",
  "string.max": "L'auteur ne peut pas dépasser 150 caractères.",
};

/** Messages Joi du nombre d'exemplaires. */
const COPIES_MESSAGES = {
  "number.base": "Le nombre d'exemplaires doit être un nombre.",
  "number.integer": "Le nombre d'exemplaires doit être un entier.",
  "number.min": "Le nombre d'exemplaires doit être au moins 1.",
  "number.max": "Le nombre d'exemplaires ne peut pas dépasser 1000.",
};

/** Schéma Joi du corps de création d'un livre. */
exports.bookCreateSchema = Joi.object({
  title: Joi.string()
    .trim()
    .min(1)
    .max(200)
    .required()
    .messages(TITLE_MESSAGES),
  author: Joi.string()
    .trim()
    .min(1)
    .max(150)
    .required()
    .messages(AUTHOR_MESSAGES),
  isbn: isbnBaseSchema.required().messages({
    "any.required": "L'ISBN est requis.",
  }),
  copiesTotal: Joi.number()
    .integer()
    .min(1)
    .max(1000)
    .default(1)
    .messages(COPIES_MESSAGES),
});

/** Schéma Joi du corps de mise à jour partielle d'un livre. */
exports.bookUpdateSchema = Joi.object({
  title: Joi.string().trim().min(1).max(200).messages(TITLE_MESSAGES),
  author: Joi.string().trim().min(1).max(150).messages(AUTHOR_MESSAGES),
  isbn: isbnBaseSchema,
  copiesTotal: Joi.number()
    .integer()
    .min(1)
    .max(1000)
    .messages(COPIES_MESSAGES),
})
  .min(1)
  .messages({
    "object.min": "Au moins un champ doit être fourni pour la mise à jour.",
  });

/** Schéma Joi des paramètres de liste des livres. */
exports.bookListQuerySchema = Joi.object({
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
  available: Joi.boolean().messages({
    "boolean.base": "Le filtre available doit être un booléen.",
  }),
});

/** Schéma Joi de l'identifiant UUID d'un livre. */
exports.bookIdSchema = Joi.object({
  id: Joi.string().guid({ version: "uuidv4" }).required().messages({
    "any.required": "L'identifiant du livre est requis.",
    "string.base": "L'identifiant du livre doit être une chaîne de caractères.",
    "string.empty": "L'identifiant du livre est requis.",
    "string.guid": "L'identifiant du livre doit être un UUID valide.",
  }),
});
