const Joi = require("joi");
const constants = require("../constants");

const LOAN_STATUS_VALUES = Object.values(constants.LOAN_STATUS);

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
  status: Joi.string()
    .valid(...LOAN_STATUS_VALUES)
    .messages({
      "any.only": constants.LOAN_STATUS_ONLY_MESSAGE,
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
