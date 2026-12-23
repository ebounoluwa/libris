const errors = require("../errors");

/** Lève une erreur si au moins un prêt référence le membre. */
exports.ensureMemberNotLoaned = (loanCount) => {
  if (loanCount > 0) {
    throw errors.memberHasLoansError();
  }
};
