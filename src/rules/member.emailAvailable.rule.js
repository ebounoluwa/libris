const errors = require("../errors");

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
