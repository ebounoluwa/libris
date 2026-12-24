const errors = require("../errors");
const { LOAN_STATUS, MEMBER_STATUS } = require("../constants");

/**
 * Règles métier du domaine loans.
 *
 * Chaque règle vérifie une condition métier et lève une erreur AppError si elle n'est pas respectée.
 * Les règles sont pures : aucune I/O, aucune connaissance de HTTP.
 */

/** Lève une erreur si le membre n'est pas actif. */
exports.ensureMemberActive = (member) => {
  if (member.status !== MEMBER_STATUS.ACTIVE) {
    throw errors.memberSuspendedError();
  }
};

/** Lève une erreur si le membre a déjà un prêt actif ou en retard pour ce livre. */
exports.ensureNoActiveLoan = (hasActiveLoan) => {
  if (hasActiveLoan) {
    throw errors.loanAlreadyActiveError();
  }
};

/** Lève une erreur si le membre a atteint son quota de prêts actifs. */
exports.ensureLoanQuotaAvailable = (activeLoanCount, maxActiveLoans) => {
  if (activeLoanCount >= maxActiveLoans) {
    throw errors.loanQuotaExceededError();
  }
};

/** Lève une erreur si aucun exemplaire du livre n'est disponible. */
exports.ensureBookAvailable = (book) => {
  if (book.copiesAvailable <= 0) {
    throw errors.bookUnavailableError();
  }
};

/** Lève une erreur si le prêt est introuvable. */
exports.ensureLoanExists = (loan) => {
  if (!loan) {
    throw errors.loanNotFoundError();
  }
};

/** Lève une erreur si le prêt a déjà été retourné. */
exports.ensureLoanNotReturned = (loan) => {
  if (loan.status === LOAN_STATUS.RETURNED) {
    throw errors.loanAlreadyReturnedError();
  }
};

/** Vérifie qu'un prêt existe et n'a pas déjà été retourné. */
exports.ensureLoanReturnable = (loan) => {
  exports.ensureLoanExists(loan);
  exports.ensureLoanNotReturned(loan);
};

/** Lève BOOK_UNAVAILABLE si la décrémentation transactionnelle du stock a échoué. */
exports.ensureBookReserved = (loan) => {
  if (!loan) {
    throw errors.bookUnavailableError();
  }
};

/** Lève LOAN_ALREADY_RETURNED si la mise à jour transactionnelle du retour a échoué. */
exports.ensureLoanReturnCompleted = (loan) => {
  if (!loan) {
    throw errors.loanAlreadyReturnedError();
  }
};
