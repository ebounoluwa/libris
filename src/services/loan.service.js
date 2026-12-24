const repositories = require("../repositories");
const helpers = require("../helpers");
const rules = require("../rules");
const views = require("../views");

/** Retourne une page de prêts filtrée. */
exports.listLoans = (filters) => helpers.listLoans(filters);

/** Retourne l'historique des prêts d'un membre. */
exports.listMemberLoans = (memberId, filters) =>
  helpers.listMemberLoans(memberId, filters);

/** Retourne le détail d'un prêt ou lève LOAN_NOT_FOUND. */
exports.getLoan = (id) => helpers.getLoanById(id);

/** Prépare puis crée un prêt en décrémentant le stock du livre. */
exports.createLoan = async (data) => {
  const payload = await helpers.prepareLoanCreation(data);
  const loan = await repositories.createLoan(payload, views.LOAN_VIEW);
  rules.ensureBookReserved(loan);

  return loan;
};

/** Prépare puis enregistre le retour d'un prêt avec son amende éventuelle. */
exports.returnLoan = async (id) => {
  const payload = await helpers.prepareLoanReturn(id);
  const loan = await repositories.updateLoanReturn(
    id,
    payload,
    views.LOAN_VIEW,
  );
  rules.ensureLoanReturnCompleted(loan);

  return loan;
};

/** Bascule les prêts ACTIVE échus en OVERDUE et retourne le nombre mis à jour. */
exports.markOverdueLoans = (now) => repositories.markOverdueLoans(now);
