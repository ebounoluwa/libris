const argon2 = require('argon2');

/** Hachage et vérification des mots de passe (argon2). */

// Produit un hash argon2 salé à stocker en base (jamais le mot de passe en clair).
exports.hash = (plainPassword) => argon2.hash(plainPassword);

// argon2.verify attend le hash stocké en premier puis le mot de passe en clair.
exports.verify = (plainPassword, passwordHash) => argon2.verify(passwordHash, plainPassword);
