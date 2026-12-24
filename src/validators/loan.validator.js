const Joi = require("joi");
const { LOAN_STATUS } = require("../constants");

const LOAN_STATUS_VALUES = Object.values(LOAN_STATUS);
const LOAN_STATUS_ONLY_MESSAGE = `Le statut doit être ${LOAN_STATUS.ACTIVE}, ${LOAN_STATUS.RETURNED} ou ${LOAN_STATUS.OVERDUE}.`;

/** Messages Joi de pagination. */
const PAGE_MESSAGES = {
  "number.base": "La page doit être un nombre.",
  "number.integer": "La page doit être un entier.",
  "number.min": "La page doit être supérieure ou égale à 1.",
};

const LIMIT_MESSAGES = {
  "number.base": "La limite doit être un nombre.",
  "number.integer": "La limite doit être un entier.",
  "number.min": "La limite doit être supérieure ou égale à 1.",
  "number.max": "La limite ne peut pas dépasser 100.",
};

/** Construit un schéma Joi d'identifiant UUID v4 avec des messages adaptés. */
const buildUuidSchema = (label) =>
  Joi.string()
    .guid({ version: "uuidv4" })
    .messages({
      "string.base": `L'identifiant ${label} doit être une chaîne de caractères.`,
      "string.empty": `L'identifiant ${label} est requis.`,
      "string.guid": `L'identifiant ${label} doit être un UUID valide.`,
    });

/** Champs de pagination et de statut communs aux listes de prêts. */
const listQueryFields = {
  page: Joi.number().integer().min(1).default(1).messages(PAGE_MESSAGES),
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(20)
    .messages(LIMIT_MESSAGES),
  status: Joi.string()
    .valid(...LOAN_STATUS_VALUES)
    .messages({
      "any.only": LOAN_STATUS_ONLY_MESSAGE,
      "string.base": "Le statut doit être une chaîne de caractères.",
    }),
};

/** Schéma Joi du corps de création d'un prêt. */
exports.loanCreateSchema = Joi.object({
  bookId: buildUuidSchema("du livre").required().messages({
    "any.required": "L'identifiant du livre est requis.",
  }),
  memberId: buildUuidSchema("du membre").required().messages({
    "any.required": "L'identifiant du membre est requis.",
  }),
});

/** Schéma Joi des paramètres de liste des prêts. */
exports.loanListQuerySchema = Joi.object({
  ...listQueryFields,
  memberId: buildUuidSchema("du membre"),
  bookId: buildUuidSchema("du livre"),
});

/** Schéma Joi des paramètres de liste des prêts d'un membre. */
exports.loanHistoryQuerySchema = Joi.object({
  ...listQueryFields,
});

/** Schéma Joi de l'identifiant UUID d'un prêt. */
exports.loanIdSchema = Joi.object({
  id: buildUuidSchema("du prêt").required().messages({
    "any.required": "L'identifiant du prêt est requis.",
  }),
});
