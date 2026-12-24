const config = require("../config");
const repositories = require("../repositories");
const builders = require("../builders");
const views = require("../views");
const rules = require("../rules");
const utils = require("../utils");
const pagination = require("./pagination.helper");

/** Construit le filtre Prisma des listes de prêts. */
const buildLoanWhere = ({ status, memberId, bookId } = {}) => {
  const where = {};

  if (status) {
    where.status = status;
  }

  if (memberId) {
    where.memberId = memberId;
  }

  if (bookId) {
    where.bookId = bookId;
  }

  return where;
};

/**
 * Retourne une page de prêts filtrée, triée par date d'emprunt décroissante.
 */
exports.listLoans = async ({ page, limit, status, memberId, bookId } = {}) => {
  const where = buildLoanWhere({ status, memberId, bookId });
  const paginationParams = pagination.normalizePagination({ page, limit });
  const [items, total] = await Promise.all([
    repositories.findLoans(
      {
        where,
        orderBy: { borrowedAt: "desc" },
        skip: paginationParams.skip,
        take: paginationParams.take,
      },
      views.LOAN_VIEW,
    ),
    repositories.countLoans(where),
  ]);

  return {
    items,
    meta: pagination.buildPaginationMeta({
      page: paginationParams.page,
      limit: paginationParams.limit,
      total,
    }),
  };
};

/**
 * Retourne une page de prêts pour un membre existant.
 */
exports.listMemberLoans = async (memberId, filters = {}) => {
  const member = await repositories.findMemberById(
    memberId,
    views.MEMBER_SUMMARY_VIEW,
  );
  rules.ensureMemberExists(member);

  return exports.listLoans({ ...filters, memberId });
};

/**
 * Retourne le prêt correspondant à l'identifiant ou lève LOAN_NOT_FOUND.
 */
exports.getLoanById = async (id) => {
  const loan = await repositories.findLoanById(id, views.LOAN_VIEW);
  rules.ensureLoanExists(loan);

  return loan;
};

/** Calcule la date d'échéance d'un prêt à partir de sa date d'emprunt. */
exports.calculateLoanDueDate = (
  borrowedAt,
  durationDays = config.loans.durationDays,
) => utils.addDays(borrowedAt, durationDays);

/**
 * Calcule l'amende d'un prêt : chaque jour de retard entamé est dû,
 * aucun montant n'est dû avant ou à l'échéance.
 */
exports.calculateLoanFine = (
  dueAt,
  now = new Date(),
  finePerDay = config.loans.finePerDay,
) => {
  if (now <= dueAt) {
    return 0;
  }

  const lateDays = utils.diffInDaysCeil(now, dueAt);

  return utils.roundMoney(lateDays * finePerDay);
};

/**
 * Prépare le payload de création d'un prêt après application des règles d'emprunt.
 */
exports.prepareLoanCreation = async ({ bookId, memberId }) => {
  const member = await repositories.findMemberById(memberId, views.MEMBER_VIEW);
  rules.ensureMemberExists(member);
  rules.ensureMemberActive(member);

  const book = await repositories.findBookById(bookId, views.BOOK_VIEW);
  rules.ensureBookExists(book);

  const hasActiveLoan = await repositories.hasActiveLoanForBookAndMember(
    bookId,
    memberId,
  );
  rules.ensureNoActiveLoan(hasActiveLoan);

  const activeLoanCount = await repositories.countActiveLoansByMember(memberId);
  rules.ensureLoanQuotaAvailable(
    activeLoanCount,
    config.loans.maxActivePerMember,
  );

  rules.ensureBookAvailable(book);

  const borrowedAt = new Date();
  const dueAt = exports.calculateLoanDueDate(borrowedAt);

  return builders.buildLoanCreatePayload({
    bookId,
    memberId,
    borrowedAt,
    dueAt,
  });
};

/**
 * Prépare le payload de retour d'un prêt et calcule l'amende éventuelle.
 */
exports.prepareLoanReturn = async (id) => {
  const loan = await repositories.findLoanById(id, views.LOAN_VIEW);
  rules.ensureLoanReturnable(loan);

  const returnedAt = new Date();
  const fineAmount = exports.calculateLoanFine(loan.dueAt, returnedAt);

  return builders.buildLoanReturnPayload({ returnedAt, fineAmount });
};
