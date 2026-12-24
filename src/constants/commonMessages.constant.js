/** Messages Joi partagés pour un email normalisé. */
exports.EMAIL_MESSAGES = {
  "any.required": "L'email est requis.",
  "string.base": "L'email doit être une chaîne de caractères.",
  "string.empty": "L'email est requis.",
  "string.email": "L'email doit être une adresse email valide.",
};

/** Messages Joi partagés pour un nom. */
exports.NAME_MESSAGES = {
  "any.required": "Le nom est requis.",
  "string.base": "Le nom doit être une chaîne de caractères.",
  "string.empty": "Le nom est requis.",
  "string.min": "Le nom doit contenir au moins 2 caractères.",
  "string.max": "Le nom ne peut pas dépasser 100 caractères.",
};

/** Messages Joi partagés pour la pagination des listes. */
exports.PAGE_MESSAGES = {
  "number.base": "La page doit être un nombre.",
  "number.integer": "La page doit être un entier.",
  "number.min": "La page doit être supérieure ou égale à 1.",
};

exports.LIMIT_MESSAGES = {
  "number.base": "La limite doit être un nombre.",
  "number.integer": "La limite doit être un entier.",
  "number.min": "La limite doit être supérieure ou égale à 1.",
  "number.max": "La limite ne peut pas dépasser 100.",
};

/** Messages Joi partagés pour une mise à jour partielle. */
exports.PARTIAL_UPDATE_MESSAGES = {
  "object.min": "Au moins un champ doit être fourni pour la mise à jour.",
};
