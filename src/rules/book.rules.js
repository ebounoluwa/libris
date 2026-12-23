const errors = require("../errors");

/**
 * Règles métier du domaine books.
 *
 * Chaque règle vérifie une condition métier et lève une erreur AppError si elle n'est pas respectée.
 * Les règles sont pures : aucune I/O, aucune connaissance de HTTP.
 */

/** Lève une erreur si le livre est introuvable. */
exports.ensureBookExists = (book) => {
  if (!book) {
    throw errors.bookNotFoundError();
  }
};

/** Lève une erreur si l'ISBN est déjà utilisé par un autre livre. */
exports.ensureIsbnAvailable = (existingBook, currentBookId = null) => {
  if (existingBook && existingBook.id !== currentBookId) {
    throw errors.bookIsbnAlreadyExistsError();
  }
};

/**
 * Lève une erreur si le total d'exemplaires est inférieur aux prêts en cours
 * ou si les exemplaires disponibles sont incohérents.
 */
exports.ensureCopiesConsistent = ({
  copiesTotal,
  copiesAvailable,
  loanedCopies = 0,
}) => {
  if (copiesTotal < loanedCopies) {
    throw errors.bookCopiesBelowLoanedError();
  }

  if (copiesAvailable < 0 || copiesAvailable > copiesTotal) {
    throw errors.bookCopiesBelowLoanedError(
      "Le nombre d'exemplaires disponibles est incohérent.",
    );
  }
};

/** Lève une erreur si au moins un prêt référence le livre. */
exports.ensureBookNotLoaned = (loanCount) => {
  if (loanCount > 0) {
    throw errors.bookHasLoansError();
  }
};
