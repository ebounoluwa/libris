const repositories = require("../repositories");
const helpers = require("../helpers");
const views = require("../views");

/** Retourne une page de membres filtrée. */
exports.listMembers = (filters) => helpers.listMembers(filters);

/** Retourne le détail d'un membre ou lève MEMBER_NOT_FOUND. */
exports.getMemberById = (id) => helpers.getMemberById(id);

/** Prépare puis crée un membre. */
exports.createMember = async (data) => {
  const payload = await helpers.prepareMemberCreation(data);

  return repositories.createMember(payload, views.MEMBER_VIEW);
};

/** Prépare puis applique la mise à jour partielle d'un membre. */
exports.updateMember = async (id, data) => {
  const payload = await helpers.prepareMemberUpdate(id, data);

  return repositories.updateMember(id, payload, views.MEMBER_VIEW);
};

/** Prépare puis applique le changement de statut d'un membre. */
exports.updateMemberStatus = async (id, data) => {
  const payload = await helpers.prepareMemberStatusUpdate(id, data);

  return repositories.updateMember(id, payload, views.MEMBER_VIEW);
};

/** Vérifie les conditions de suppression puis supprime le membre. */
exports.deleteMember = async (id) => {
  await helpers.prepareMemberDeletion(id);

  return repositories.deleteMember(id);
};
