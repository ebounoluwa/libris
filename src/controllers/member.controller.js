const services = require("../services");
const utils = require("../utils");
const { HTTP_STATUS } = require("../constants");

/** Adaptation HTTP de la liste paginée des membres. */
exports.listMembers = async (req, res) => {
  const data = await services.listMembers(req.query);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Liste des membres récupérée avec succès.",
    data,
  });
};

/** Adaptation HTTP de l'historique des prêts d'un membre. */
exports.listMemberLoans = async (req, res) => {
  const page = await services.listMemberLoans(req.params.id, req.query);
  const data = {
    ...page,
    items: page.items.map((loan) => ({
      ...loan,
      fineAmount: utils.formatMoney(loan.fineAmount),
    })),
  };

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Historique des prêts du membre récupéré avec succès.",
    data,
  });
};

/** Adaptation HTTP du détail d'un membre. */
exports.getMemberById = async (req, res) => {
  const member = await services.getMemberById(req.params.id);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Membre récupéré avec succès.",
    data: member,
  });
};

/** Adaptation HTTP de la création d'un membre. */
exports.createMember = async (req, res) => {
  const member = await services.createMember(req.body);

  return res.status(HTTP_STATUS.CREATED).json({
    success: true,
    statusCode: HTTP_STATUS.CREATED,
    message: "Membre créé avec succès.",
    data: member,
  });
};

/** Adaptation HTTP de la mise à jour partielle d'un membre. */
exports.updateMember = async (req, res) => {
  const member = await services.updateMember(req.params.id, req.body);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Membre mis à jour avec succès.",
    data: member,
  });
};

/** Adaptation HTTP du changement de statut d'un membre. */
exports.updateMemberStatus = async (req, res) => {
  const member = await services.updateMemberStatus(req.params.id, req.body);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Statut du membre mis à jour avec succès.",
    data: member,
  });
};

/** Adaptation HTTP de la suppression d'un membre. */
exports.deleteMember = async (req, res) => {
  await services.deleteMember(req.params.id);

  return res.status(HTTP_STATUS.NO_CONTENT).end();
};
