const { prisma } = require("../../lib/prisma");

/**
 * Recherche les livres correspondant aux critères fournis, avec la projection demandée.
 */
exports.findBooks = (
  { where = {}, orderBy = { title: "asc" }, skip = 0, take = 20 },
  views,
) =>
  prisma.book.findMany({
    where,
    orderBy,
    skip,
    take,
    select: views,
  });

/**
 * Compte les livres correspondant aux critères de filtre fournis.
 */
exports.countBooks = (where = {}) =>
  prisma.book.count({
    where,
  });

/**
 * Recherche un livre par son identifiant, avec la projection fournie.
 */
exports.findBookById = (id, views) =>
  prisma.book.findUnique({
    where: { id },
    select: views,
  });

/**
 * Crée un livre, avec la projection fournie.
 */
exports.createBook = (data, views) =>
  prisma.book.create({
    data,
    select: views,
  });

/**
 * Met à jour un livre par son identifiant, avec la projection fournie.
 */
exports.updateBook = (id, data, views) =>
  prisma.book.update({
    where: { id },
    data,
    select: views,
  });

/**
 * Supprime un livre par son identifiant.
 */
exports.deleteBook = (id) =>
  prisma.book.delete({
    where: { id },
  });

/**
 * Compte les prêts (actifs ou historiques) référençant un livre.
 */
exports.countLoansByBook = (bookId) =>
  prisma.loan.count({
    where: { bookId },
  });
