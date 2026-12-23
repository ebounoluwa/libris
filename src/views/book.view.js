/** Projection complète d'un livre (champs renvoyés dans les réponses). */
exports.BOOK_VIEW = {
  id: true,
  title: true,
  author: true,
  isbn: true,
  copiesTotal: true,
  copiesAvailable: true,
  createdAt: true,
  updatedAt: true,
};

/** Projection résumée d'un livre, réutilisée par les prêts. */
exports.BOOK_SUMMARY_VIEW = {
  id: true,
  title: true,
  author: true,
  isbn: true,
};
