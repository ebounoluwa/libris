const argon2 = require("argon2");
const { getArgon2Options } = require("./argon2.util");

/** Hachage et vérification des mots de passe (argon2). */

exports.hash = (plainPassword) =>
  argon2.hash(plainPassword, getArgon2Options());

exports.verifyPassword = (plainPassword, passwordHash) =>
  argon2.verify(passwordHash, plainPassword);

exports.verify = exports.verifyPassword;
