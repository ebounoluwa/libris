const crypto = require("crypto");
const argon2 = require("argon2");
const config = require("../config");

/**
 * Génère une empreinte SHA-256 à partir d'une chaîne.
 */
exports.hashInSha = (value) => {
  return crypto.createHash("sha256").update(value).digest("hex");
};

/**
 * Hache un mot de passe avec Argon2.
 */
exports.hashPassword = async (password) => {
  return argon2.hash(password, {
    memoryCost: config.argon2.memoryCost,
    timeCost: config.argon2.timeCost,
    parallelism: config.argon2.parallelism,
    hashLength: config.argon2.hashLength,
  });
};

/**
 * Vérifie un mot de passe par rapport à son hash stocké en base.
 */
exports.verifyPassword = async (passwordInBDD, passwordSeizure) => {
  return argon2.verify(passwordInBDD, passwordSeizure);
};

/**
 * Génère un token aléatoire sécurisé.
 */
exports.generateResetToken = () => {
  return crypto.randomBytes(32).toString("hex");
};

/**
 * Génère un identifiant unique universel.
 */
exports.generateUuid = () => {
  return crypto.randomUUID();
};
