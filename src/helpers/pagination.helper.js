/**
 * Normalise la pagination et calcule le décalage de requête.
 */
exports.normalizePagination = ({ page = 1, limit = 20 } = {}) => ({
  page,
  limit,
  skip: (page - 1) * limit,
  take: limit,
});

/**
 * Construit les métadonnées de pagination renvoyées au client.
 */
exports.buildPaginationMeta = ({ page, limit, total }) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});
