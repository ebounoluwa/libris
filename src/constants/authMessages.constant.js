/** Messages Joi du mot de passe lorsqu'il est simplement requis. */
exports.PASSWORD_REQUIRED_MESSAGES = {
  "any.required": "Le mot de passe est requis.",
  "string.base": "Le mot de passe doit être une chaîne de caractères.",
  "string.empty": "Le mot de passe est requis.",
};

/** Messages Joi du mot de passe soumis à la complexité minimale. */
exports.PASSWORD_MESSAGES = {
  ...exports.PASSWORD_REQUIRED_MESSAGES,
  "string.min": "Le mot de passe doit contenir au moins 8 caractères.",
  "string.pattern.base":
    "Le mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.",
};

/** Messages Joi du nouveau mot de passe lors d'un changement. */
exports.NEW_PASSWORD_MESSAGES = {
  "any.required": "Le nouveau mot de passe est requis.",
  "string.base": "Le nouveau mot de passe doit être une chaîne de caractères.",
  "string.empty": "Le nouveau mot de passe est requis.",
  "string.min": "Le nouveau mot de passe doit contenir au moins 8 caractères.",
  "string.pattern.base":
    "Le nouveau mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.",
};

/** Messages Joi du mot de passe actuel lors d'un changement. */
exports.CURRENT_PASSWORD_MESSAGES = {
  "any.required": "Le mot de passe actuel est requis.",
  "string.base": "Le mot de passe actuel doit être une chaîne de caractères.",
  "string.empty": "Le mot de passe actuel est requis.",
};
