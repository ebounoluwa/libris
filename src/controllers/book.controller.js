const services = require("../services");
const { HTTP_STATUS } = require("../constants");

/** Adaptation HTTP de la liste paginée des livres. */
exports.listBooks = async (req, res) => {
  const data = await services.listBooks(req.query);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Liste des livres récupérée avec succès.",
    data,
  });
};

/** Adaptation HTTP du détail d'un livre. */
exports.getBookById = async (req, res) => {
  const book = await services.getBookById(req.params.id);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Livre récupéré avec succès.",
    data: book,
  });
};

/** Adaptation HTTP de la création d'un livre. */
exports.createBook = async (req, res) => {
  const book = await services.createBook(req.body);

  return res.status(HTTP_STATUS.CREATED).json({
    success: true,
    statusCode: HTTP_STATUS.CREATED,
    message: "Livre créé avec succès.",
    data: book,
  });
};

/** Adaptation HTTP de la mise à jour partielle d'un livre. */
exports.updateBook = async (req, res) => {
  const book = await services.updateBook(req.params.id, req.body);

  return res.status(HTTP_STATUS.OK).json({
    success: true,
    statusCode: HTTP_STATUS.OK,
    message: "Livre mis à jour avec succès.",
    data: book,
  });
};

/** Adaptation HTTP de la suppression d'un livre. */
exports.deleteBook = async (req, res) => {
  await services.deleteBook(req.params.id);

  return res.status(HTTP_STATUS.NO_CONTENT).end();
};
