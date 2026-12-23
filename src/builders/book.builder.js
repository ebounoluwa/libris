/** Assemble le payload de création d'un livre. */
exports.buildBookCreatePayload = ({
  title,
  author,
  isbn,
  copiesTotal,
  copiesAvailable,
}) => ({
  title,
  author,
  isbn,
  copiesTotal,
  copiesAvailable,
});

/** Assemble le payload de mise à jour partielle d'un livre. */
exports.buildBookUpdatePayload = ({
  title,
  author,
  isbn,
  copiesTotal,
  copiesAvailable,
}) => ({
  title,
  author,
  isbn,
  copiesTotal,
  copiesAvailable,
});
