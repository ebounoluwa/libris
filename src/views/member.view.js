/** Projection complète d'un membre (champs renvoyés dans les réponses). */
exports.MEMBER_VIEW = {
  id: true,
  name: true,
  email: true,
  phone: true,
  status: true,
  createdAt: true,
  updatedAt: true,
};

/** Projection résumée d'un membre, réutilisée par les prêts. */
exports.MEMBER_SUMMARY_VIEW = {
  id: true,
  name: true,
  email: true,
};
