const errors = require("../errors");

/**
 * Règles métier du domaine members.
 *
 * Chaque règle vérifie une condition métier et lève une erreur AppError si elle n'est pas respectée.
 * Les règles sont pures : aucune I/O, aucune connaissance de HTTP.
 */

/** Lève une erreur si le membre est introuvable. */
exports.ensureMemberExists = (member) => {
  if (!member) {
    throw errors.memberNotFoundError();
  }
};

/**
 * Lève une erreur si l'email est déjà utilisé par un autre membre.
 * Le membre courant est ignoré lors d'une mise à jour.
 */
exports.ensureMemberEmailAvailable = (
  existingMember,
  currentMemberId = null,
) => {
  if (existingMember && existingMember.id !== currentMemberId) {
    throw errors.memberEmailAlreadyExistsError();
  }
};

/** Lève une erreur si au moins un prêt référence le membre. */
exports.ensureMemberNotLoaned = (loanCount) => {
  if (loanCount > 0) {
    throw errors.memberHasLoansError();
  }
};
