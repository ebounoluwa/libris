const crypto = require("crypto");
const argon2 = require("argon2");
const { getArgon2Options } = require("./argon2.util");

/**
 * Génère un code OTP numérique de la longueur demandée (zéros initiaux conservés).
 */
exports.generateOtpCode = (length) =>
  Array.from({ length }, () => crypto.randomInt(0, 10)).join("");

/**
 * Hache un code OTP avec argon2 avant persistance.
 */
exports.hashOtpCode = (code) => argon2.hash(code, getArgon2Options());

/**
 * Vérifie un code OTP en clair contre son hash argon2.
 */
exports.verifyOtpCode = (code, codeHash) => argon2.verify(codeHash, code);
