const errors = require('../errors');

/** Lève une erreur si l'email est déjà utilisé. */
exports.assertEmailAvailable = (existingUser) => {
    // Un utilisateur trouvé bloque la création d'un doublon (409).
    if (existingUser) {
        throw errors.emailAlreadyExistsError();
    }
};
