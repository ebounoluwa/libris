const services = require("../services");
const utils = require("../utils");
const { HTTP_STATUS } = require("../constants");

/** Formate un prêt pour la réponse HTTP, avec un montant à deux décimales. */
const formatLoan = (loan) => ({
  ...loan,
  fineAmount: utils.formatMoney(loan.fineAmount),
});

/** Formate une page de prêts pour la réponse HTTP. */
const formatLoanPage = (page) => ({
  ...page,
  items: page.items.map(formatLoan),
});

/** Adaptation HTTP de la liste paginée et filtrée des prêts. */
exports.listLoans = async (req, res) => {
  const data = formatLoanPage(await services.listLoans(req.query));

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Liste des prêts récupérée avec succès.",
    data,
  });
};

/** Adaptation HTTP de l'historique des prêts d'un membre. */
exports.listMemberLoans = async (req, res) => {
  const data = formatLoanPage(
    await services.listMemberLoans(req.params.id, req.query),
  );

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Historique des prêts du membre récupéré avec succès.",
    data,
  });
};

/** Adaptation HTTP du détail d'un prêt. */
exports.getLoan = async (req, res) => {
  const loan = formatLoan(await services.getLoan(req.params.id));

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Prêt récupéré avec succès.",
    data: loan,
  });
};

/** Adaptation HTTP de la création d'un prêt. */
exports.createLoan = async (req, res) => {
  const loan = formatLoan(await services.createLoan(req.body));

  return res.status(HTTP_STATUS.CREATED).json({
    success: true,
    statusCode: HTTP_STATUS.CREATED,
    message: "Prêt créé avec succès.",
    data: loan,
  });
};

/** Adaptation HTTP de l'enregistrement du retour d'un prêt. */
exports.returnLoan = async (req, res) => {
  const loan = formatLoan(await services.returnLoan(req.params.id));

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Retour du prêt enregistré avec succès.",
    data: loan,
  });
};
