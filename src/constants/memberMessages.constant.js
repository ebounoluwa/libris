const { MEMBER_STATUS } = require("./memberStatus.constant");

/** Message Joi du statut d'un membre. */
exports.MEMBER_STATUS_ONLY_MESSAGE = `Le statut doit être ${MEMBER_STATUS.ACTIVE} ou ${MEMBER_STATUS.SUSPENDED}.`;

/** Messages Joi du statut d'un membre. */
exports.MEMBER_STATUS_MESSAGES = {
  "any.required": "Le statut est requis.",
  "any.only": exports.MEMBER_STATUS_ONLY_MESSAGE,
  "string.base": "Le statut doit être une chaîne de caractères.",
  "string.empty": "Le statut est requis.",
};

/** Messages Joi du téléphone d'un membre. */
exports.MEMBER_PHONE_MESSAGES = {
  "string.base": "Le téléphone doit être une chaîne de caractères.",
  "string.empty": "Le téléphone ne peut pas être vide.",
  "string.pattern.base":
    "Le téléphone doit contenir 6 à 20 caractères : chiffres, +, espaces, tirets ou parenthèses.",
};
