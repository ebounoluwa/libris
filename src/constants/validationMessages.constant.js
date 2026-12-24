const { MEMBER_STATUS } = require("./memberStatus.constant");
const { LOAN_STATUS } = require("./loanStatus.constant");

/** Messages Joi partagés pour un email normalisé. */
const EMAIL_MESSAGES = {
  "any.required": "L'email est requis.",
  "string.base": "L'email doit être une chaîne de caractères.",
  "string.empty": "L'email est requis.",
  "string.email": "L'email doit être une adresse email valide.",
};

/** Messages Joi partagés pour un nom. */
const NAME_MESSAGES = {
  "any.required": "Le nom est requis.",
  "string.base": "Le nom doit être une chaîne de caractères.",
  "string.empty": "Le nom est requis.",
  "string.min": "Le nom doit contenir au moins 2 caractères.",
  "string.max": "Le nom ne peut pas dépasser 100 caractères.",
};

/** Messages Joi du mot de passe lorsqu'il est simplement requis. */
const PASSWORD_REQUIRED_MESSAGES = {
  "any.required": "Le mot de passe est requis.",
  "string.base": "Le mot de passe doit être une chaîne de caractères.",
  "string.empty": "Le mot de passe est requis.",
};

/** Messages Joi du mot de passe soumis à la complexité minimale. */
const PASSWORD_MESSAGES = {
  ...PASSWORD_REQUIRED_MESSAGES,
  "string.min": "Le mot de passe doit contenir au moins 8 caractères.",
  "string.pattern.base":
    "Le mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.",
};

/** Messages Joi du nouveau mot de passe lors d'un changement. */
const NEW_PASSWORD_MESSAGES = {
  "any.required": "Le nouveau mot de passe est requis.",
  "string.base": "Le nouveau mot de passe doit être une chaîne de caractères.",
  "string.empty": "Le nouveau mot de passe est requis.",
  "string.min": "Le nouveau mot de passe doit contenir au moins 8 caractères.",
  "string.pattern.base":
    "Le nouveau mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.",
};

/** Messages Joi du mot de passe actuel lors d'un changement. */
const CURRENT_PASSWORD_MESSAGES = {
  "any.required": "Le mot de passe actuel est requis.",
  "string.base": "Le mot de passe actuel doit être une chaîne de caractères.",
  "string.empty": "Le mot de passe actuel est requis.",
};

/** Messages Joi de pagination et de recherche pour les listes. */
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

const PARTIAL_UPDATE_MESSAGES = {
  "object.min": "Au moins un champ doit être fourni pour la mise à jour.",
};

/** Messages Joi du statut d'un membre. */
const MEMBER_STATUS_ONLY_MESSAGE = `Le statut doit être ${MEMBER_STATUS.ACTIVE} ou ${MEMBER_STATUS.SUSPENDED}.`;

const MEMBER_STATUS_MESSAGES = {
  "any.required": "Le statut est requis.",
  "any.only": MEMBER_STATUS_ONLY_MESSAGE,
  "string.base": "Le statut doit être une chaîne de caractères.",
  "string.empty": "Le statut est requis.",
};

/** Messages Joi du téléphone d'un membre. */
const MEMBER_PHONE_MESSAGES = {
  "string.base": "Le téléphone doit être une chaîne de caractères.",
  "string.empty": "Le téléphone ne peut pas être vide.",
  "string.pattern.base":
    "Le téléphone doit contenir 6 à 20 caractères : chiffres, +, espaces, tirets ou parenthèses.",
};

/** Messages Joi du titre d'un livre. */
const BOOK_TITLE_MESSAGES = {
  "any.required": "Le titre est requis.",
  "string.base": "Le titre doit être une chaîne de caractères.",
  "string.empty": "Le titre est requis.",
  "string.min": "Le titre doit contenir au moins 1 caractère.",
  "string.max": "Le titre ne peut pas dépasser 200 caractères.",
};

/** Messages Joi de l'auteur d'un livre. */
const BOOK_AUTHOR_MESSAGES = {
  "any.required": "L'auteur est requis.",
  "string.base": "L'auteur doit être une chaîne de caractères.",
  "string.empty": "L'auteur est requis.",
  "string.min": "L'auteur doit contenir au moins 1 caractère.",
  "string.max": "L'auteur ne peut pas dépasser 150 caractères.",
};

/** Messages Joi du nombre d'exemplaires d'un livre. */
const BOOK_COPIES_MESSAGES = {
  "number.base": "Le nombre d'exemplaires doit être un nombre.",
  "number.integer": "Le nombre d'exemplaires doit être un entier.",
  "number.min": "Le nombre d'exemplaires doit être au moins 1.",
  "number.max": "Le nombre d'exemplaires ne peut pas dépasser 1000.",
};

/** Message Joi du statut d'un prêt. */
const LOAN_STATUS_ONLY_MESSAGE = `Le statut doit être ${LOAN_STATUS.ACTIVE}, ${LOAN_STATUS.RETURNED} ou ${LOAN_STATUS.OVERDUE}.`;

module.exports = {
  EMAIL_MESSAGES,
  NAME_MESSAGES,
  PASSWORD_REQUIRED_MESSAGES,
  PASSWORD_MESSAGES,
  NEW_PASSWORD_MESSAGES,
  CURRENT_PASSWORD_MESSAGES,
  PAGE_MESSAGES,
  LIMIT_MESSAGES,
  PARTIAL_UPDATE_MESSAGES,
  MEMBER_STATUS_ONLY_MESSAGE,
  MEMBER_STATUS_MESSAGES,
  MEMBER_PHONE_MESSAGES,
  BOOK_TITLE_MESSAGES,
  BOOK_AUTHOR_MESSAGES,
  BOOK_COPIES_MESSAGES,
  LOAN_STATUS_ONLY_MESSAGE,
};
