const config = require("../config");

/**
 * Options Argon2 explicites issues de la configuration validée.
 */
exports.getArgon2Options = () => ({
  memoryCost: config.argon2.memoryCost,
  timeCost: config.argon2.timeCost,
  parallelism: config.argon2.parallelism,
  hashLength: config.argon2.hashLength,
});
