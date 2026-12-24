const { prisma } = require("../../lib/prisma");
const { LOAN_STATUS } = require("../constants");

const ACTIVE_LOAN_STATUSES = [LOAN_STATUS.ACTIVE, LOAN_STATUS.OVERDUE];

/**
 * Recherche les prêts correspondant aux critères fournis, avec la projection demandée.
 */
exports.findLoans = (
  { where = {}, orderBy = { borrowedAt: "desc" }, skip = 0, take = 20 },
  views,
) =>
  prisma.loan.findMany({
    where,
    orderBy,
    skip,
    take,
    select: views,
  });

/**
 * Compte les prêts correspondant aux critères de filtre fournis.
 */
exports.countLoans = (where = {}) =>
  prisma.loan.count({
    where,
  });

/**
 * Recherche un prêt par son identifiant, avec la projection fournie.
 */
exports.findLoanById = (id, views) =>
  prisma.loan.findUnique({
    where: { id },
    select: views,
  });

/**
 * Crée un prêt en décrémentant atomiquement le stock du livre dans une transaction.
 * Retourne null si aucun exemplaire n'est disponible.
 */
exports.createLoan = (data, views) =>
  prisma.$transaction(async (transaction) => {
    const availability = await transaction.book.updateMany({
      where: { id: data.bookId, copiesAvailable: { gt: 0 } },
      data: { copiesAvailable: { decrement: 1 } },
    });

    if (availability.count === 0) {
      return null;
    }

    return transaction.loan.create({
      data,
      select: views,
    });
  });

/**
 * Enregistre le retour d'un prêt et réincrémente le stock du livre sans dépasser le total.
 * Retourne null si le prêt est introuvable ou déjà retourné.
 */
exports.updateLoanReturn = (id, data, views) =>
  prisma.$transaction(async (transaction) => {
    const currentLoan = await transaction.loan.findUnique({
      where: { id },
      select: { bookId: true },
    });

    if (!currentLoan) {
      return null;
    }

    const returned = await transaction.loan.updateMany({
      where: { id, status: { not: LOAN_STATUS.RETURNED } },
      data,
    });

    if (returned.count === 0) {
      return null;
    }

    await transaction.book.updateMany({
      where: {
        id: currentLoan.bookId,
        copiesAvailable: { lt: prisma.book.fields.copiesTotal },
      },
      data: { copiesAvailable: { increment: 1 } },
    });

    return transaction.loan.findUnique({
      where: { id },
      select: views,
    });
  });

/**
 * Compte les prêts actifs ou en retard d'un membre.
 */
exports.countActiveLoansByMember = (memberId) =>
  prisma.loan.count({
    where: {
      memberId,
      status: { in: ACTIVE_LOAN_STATUSES },
    },
  });

/**
 * Indique si un membre a déjà un prêt actif ou en retard pour un livre donné.
 */
exports.hasActiveLoanForBookAndMember = async (bookId, memberId) => {
  const loan = await prisma.loan.findFirst({
    where: {
      bookId,
      memberId,
      status: { in: ACTIVE_LOAN_STATUSES },
    },
    select: { id: true },
  });

  return Boolean(loan);
};

/**
 * Bascule en OVERDUE tous les prêts ACTIVE dont l'échéance est dépassée.
 * Retourne le nombre de prêts mis à jour.
 */
exports.markOverdueLoans = async (now = new Date()) => {
  const { count } = await prisma.loan.updateMany({
    where: {
      status: LOAN_STATUS.ACTIVE,
      dueAt: { lt: now },
    },
    data: {
      status: LOAN_STATUS.OVERDUE,
    },
  });

  return count;
};
