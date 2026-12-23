const express = require("express");

const middlewares = require("../middlewares");
const validators = require("../validators");
const controllers = require("../controllers");

const router = express.Router();

/** Déclare GET /books pour la liste paginée des livres. */
router.get(
  "/",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.authorize("ADMIN", "LIBRARIAN"),
  middlewares.validate(validators.bookListQuerySchema, "query"),
  controllers.listBooks,
);

/** Déclare GET /books/:id pour le détail d'un livre. */
router.get(
  "/:id",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.authorize("ADMIN", "LIBRARIAN"),
  middlewares.validate(validators.bookIdSchema, "params"),
  controllers.getBookById,
);

/** Déclare POST /books pour la création d'un livre. */
router.post(
  "/",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.authorize("ADMIN", "LIBRARIAN"),
  middlewares.validate(validators.bookCreateSchema),
  controllers.createBook,
);

/** Déclare PATCH /books/:id pour la mise à jour partielle d'un livre. */
router.patch(
  "/:id",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.authorize("ADMIN", "LIBRARIAN"),
  middlewares.validate(validators.bookIdSchema, "params"),
  middlewares.validate(validators.bookUpdateSchema),
  controllers.updateBook,
);

/** Déclare DELETE /books/:id pour la suppression d'un livre. */
router.delete(
  "/:id",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.authorize("ADMIN", "LIBRARIAN"),
  middlewares.validate(validators.bookIdSchema, "params"),
  controllers.deleteBook,
);

module.exports = router;
