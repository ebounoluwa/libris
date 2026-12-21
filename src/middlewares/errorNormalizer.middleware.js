const errors = require('../errors');

/**
 * Traduit les erreurs techniques (Prisma, JWT…) en erreurs applicatives.
 *
 * Cette fonction ne répond jamais au client : elle normalise seulement l'erreur
 * pour que le middleware de gestion des erreurs produise une réponse cohérente.
 */
exports.normalizeError = (err) => {
    // Une AppError est déjà opérationnelle : on la laisse intacte.
    if (err instanceof errors.AppError) {
        return err;
    }

    // Prisma — violation de contrainte d'unicité (champ déjà utilisé).
    if (err.code === 'P2002') {
        // Meta.target identifie la colonne en conflit quand Prisma la fournit.
        const field = err.meta?.target?.[0] || 'champ';
        return errors.resourceAlreadyExistsError(`La valeur du champ "${field}" existe déjà.`);
    }

    // Prisma — ressource non trouvée.
    if (err.code === 'P2025') {
        return errors.resourceNotFoundError('Ressource introuvable.');
    }

    // Prisma — référence invalide (clé étrangère inexistante).
    if (err.code === 'P2003') {
        return errors.validationError('Référence invalide.');
    }

    // JWT — signature invalide ou jeton mal formé.
    if (err.name === 'JsonWebTokenError') {
        return errors.unauthorizedError('Jeton invalide.');
    }

    // JWT — jeton expiré.
    if (err.name === 'TokenExpiredError') {
        return errors.unauthorizedError('Jeton expiré.');
    }

    // Erreur inconnue : le middleware de gestion la traitera en 500.
    return err;
};
