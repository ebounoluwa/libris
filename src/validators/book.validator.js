const Joi = require("joi");
const constants = require("../constants");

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

/** Schéma Joi du corps de création d'un livre. */
exports.bookCreateSchema = Joi.object({
  title: Joi.string()
    .trim()
    .min(1)
    .max(200)
    .required()
    .messages({ ...constants.BOOK_TITLE_MESSAGES }),
  author: Joi.string()
    .trim()
    .min(1)
    .max(150)
    .required()
    .messages({ ...constants.BOOK_AUTHOR_MESSAGES }),
  isbn: isbnBaseSchema.required().messages({
    "any.required": "L'ISBN est requis.",
  }),
  copiesTotal: Joi.number()
    .integer()
    .min(1)
    .max(1000)
    .default(1)
    .messages({ ...constants.BOOK_COPIES_MESSAGES }),
});

/** Schéma Joi du corps de mise à jour partielle d'un livre. */
exports.bookUpdateSchema = Joi.object({
  title: Joi.string()
    .trim()
    .min(1)
    .max(200)
    .messages({ ...constants.BOOK_TITLE_MESSAGES }),
  author: Joi.string()
    .trim()
    .min(1)
    .max(150)
    .messages({ ...constants.BOOK_AUTHOR_MESSAGES }),
  isbn: isbnBaseSchema,
  copiesTotal: Joi.number()
    .integer()
    .min(1)
    .max(1000)
    .messages({ ...constants.BOOK_COPIES_MESSAGES }),
})
  .min(1)
  .messages({ ...constants.PARTIAL_UPDATE_MESSAGES });

/** Schéma Joi des paramètres de liste des livres. */
exports.bookListQuerySchema = Joi.object({
  page: Joi.number()
    .integer()
    .min(1)
    .default(1)
    .messages({ ...constants.PAGE_MESSAGES }),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20)
    .messages({ ...constants.LIMIT_MESSAGES }),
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
