const repositories = require("../repositories");
const builders = require("../builders");
const views = require("../views");
const rules = require("../rules/book.rules");
const pagination = require("./pagination.helper");

/** Recherche le livre portant un ISBN donné, ou null s'il n'existe pas. */
const findBookByIsbn = async (isbn) => {
  const [book] = await repositories.findBooks(
    { where: { isbn }, skip: 0, take: 1 },
    views.BOOK_SUMMARY_VIEW,
  );

  return book ?? null;
};

/**
 * Retourne une page de livres filtrée, triée par titre et enrichie des métadonnées.
 */
exports.listBooks = async ({ page, limit, search, available } = {}) => {
  const where = {};

  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { author: { contains: search, mode: "insensitive" } },
      { isbn: { contains: search, mode: "insensitive" } },
    ];
  }

  if (available === true) {
    where.copiesAvailable = { gt: 0 };
  }

  const paginationParams = pagination.normalizePagination({ page, limit });
  const [items, total] = await Promise.all([
    repositories.findBooks(
      {
        where,
        orderBy: { title: "asc" },
        skip: paginationParams.skip,
        take: paginationParams.take,
      },
      views.BOOK_VIEW,
    ),
    repositories.countBooks(where),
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
 * Retourne le livre correspondant à l'identifiant ou lève BOOK_NOT_FOUND.
 */
exports.getBookById = async (id) => {
  const book = await repositories.findBookById(id, views.BOOK_VIEW);
  rules.ensureBookExists(book);

  return book;
};

/**
 * Prépare le payload de création d'un livre après vérification de l'unicité de l'ISBN.
 */
exports.prepareBookCreation = async ({
  title,
  author,
  isbn,
  copiesTotal = 1,
}) => {
  const existingBook = await findBookByIsbn(isbn);
  rules.ensureIsbnAvailable(existingBook);
  rules.ensureCopiesConsistent({
    copiesTotal,
    copiesAvailable: copiesTotal,
    loanedCopies: 0,
  });

  return builders.buildBookCreatePayload({
    title,
    author,
    isbn,
    copiesTotal,
    copiesAvailable: copiesTotal,
  });
};

/**
 * Prépare le payload de mise à jour partielle d'un livre en conservant les prêts en cours.
 */
exports.prepareBookUpdate = async (id, data) => {
  const currentBook = await repositories.findBookById(id, views.BOOK_VIEW);
  rules.ensureBookExists(currentBook);

  let nextCopiesAvailable;

  if (data.copiesTotal !== undefined) {
    const loanedCopies = currentBook.copiesTotal - currentBook.copiesAvailable;
    nextCopiesAvailable = data.copiesTotal - loanedCopies;
    rules.ensureCopiesConsistent({
      copiesTotal: data.copiesTotal,
      copiesAvailable: nextCopiesAvailable,
      loanedCopies,
    });
  }

  if (data.isbn !== undefined) {
    const existingBook = await findBookByIsbn(data.isbn);
    rules.ensureIsbnAvailable(existingBook, currentBook.id);
  }

  return builders.buildBookUpdatePayload({
    title: data.title,
    author: data.author,
    isbn: data.isbn,
    copiesTotal: data.copiesTotal,
    copiesAvailable: nextCopiesAvailable,
  });
};

/**
 * Vérifie qu'un livre existe et qu'aucun prêt ne le référence avant suppression.
 */
exports.prepareBookDeletion = async (id) => {
  const book = await repositories.findBookById(id, views.BOOK_SUMMARY_VIEW);
  rules.ensureBookExists(book);

  const loanCount = await repositories.countLoansByBook(id);
  rules.ensureBookNotLoaned(loanCount);
};
