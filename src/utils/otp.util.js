const crypto = require("crypto");
const argon2 = require("argon2");
const config = require("../config");

/**
 * Génère un code OTP numérique de la longueur demandée (zéros initiaux conservés).
 */
exports.generateOtpCode = (length) =>
  Array.from({ length }, () => crypto.randomInt(0, 10)).join("");

/**
 * Hache un code OTP avec argon2 avant persistance.
 */
exports.hashOtpCode = (code) =>
  argon2.hash(code, {
    memoryCost: config.argon2.memoryCost,
    timeCost: config.argon2.timeCost,
    parallelism: config.argon2.parallelism,
    hashLength: config.argon2.hashLength,
  });

/**
 * Vérifie un code OTP en clair contre son hash argon2.
 */
exports.verifyOtpCode = (code, codeHash) => argon2.verify(codeHash, code);
