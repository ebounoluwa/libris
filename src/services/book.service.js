const repositories = require("../repositories");
const helpers = require("../helpers");
const views = require("../views");

/** Retourne une page de livres filtrée. */
exports.listBooks = (filters) => helpers.listBooks(filters);

/** Retourne le détail d'un livre ou lève BOOK_NOT_FOUND. */
exports.getBookById = (id) => helpers.getBookById(id);

/** Prépare puis crée un livre dans le catalogue. */
exports.createBook = async (data) => {
  const payload = await helpers.prepareBookCreation(data);

  return repositories.createBook(payload, views.BOOK_VIEW);
};

/** Prépare puis applique la mise à jour partielle d'un livre. */
exports.updateBook = async (id, data) => {
  const payload = await helpers.prepareBookUpdate(id, data);

  return repositories.updateBook(id, payload, views.BOOK_VIEW);
};

/** Vérifie les conditions de suppression puis supprime le livre. */
exports.deleteBook = async (id) => {
  await helpers.prepareBookDeletion(id);

  return repositories.deleteBook(id);
};
