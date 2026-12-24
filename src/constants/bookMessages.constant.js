/** Messages Joi du titre d'un livre. */
exports.BOOK_TITLE_MESSAGES = {
  "any.required": "Le titre est requis.",
  "string.base": "Le titre doit être une chaîne de caractères.",
  "string.empty": "Le titre est requis.",
  "string.min": "Le titre doit contenir au moins 1 caractère.",
  "string.max": "Le titre ne peut pas dépasser 200 caractères.",
};

/** Messages Joi de l'auteur d'un livre. */
exports.BOOK_AUTHOR_MESSAGES = {
  "any.required": "L'auteur est requis.",
  "string.base": "L'auteur doit être une chaîne de caractères.",
  "string.empty": "L'auteur est requis.",
  "string.min": "L'auteur doit contenir au moins 1 caractère.",
  "string.max": "L'auteur ne peut pas dépasser 150 caractères.",
};

/** Messages Joi du nombre d'exemplaires d'un livre. */
exports.BOOK_COPIES_MESSAGES = {
  "number.base": "Le nombre d'exemplaires doit être un nombre.",
  "number.integer": "Le nombre d'exemplaires doit être un entier.",
  "number.min": "Le nombre d'exemplaires doit être au moins 1.",
  "number.max": "Le nombre d'exemplaires ne peut pas dépasser 1000.",
};
