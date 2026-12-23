/** Assemble le payload de création d'un membre (statut initial ACTIVE). */
exports.buildMemberCreatePayload = ({ name, email, phone }) => ({
  name,
  email,
  phone,
  status: "ACTIVE",
});

/** Assemble le payload de mise à jour partielle d'un membre. */
exports.buildMemberUpdatePayload = ({ name, email, phone }) => ({
  name,
  email,
  phone,
});
