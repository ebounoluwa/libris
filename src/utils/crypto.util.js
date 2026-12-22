const crypto = require("crypto");

/**
 * Génère un identifiant unique (UUID v4).
 */
exports.generateUuid = () => crypto.randomUUID();

/**
 * Calcule l'empreinte SHA-256 hexadécimale d'une chaîne.
 */
exports.hashSha256 = (value) =>
  crypto.createHash("sha256").update(value).digest("hex");
