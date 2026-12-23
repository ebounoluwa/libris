const express = require("express");

const middlewares = require("../middlewares");
const validators = require("../validators");
const controllers = require("../controllers");

const router = express.Router();

/** Déclare GET /members pour la liste paginée des membres. */
router.get(
  "/",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.authorize("ADMIN", "LIBRARIAN"),
  middlewares.validate(validators.memberListQuerySchema, "query"),
  controllers.listMembers,
);

/** Déclare GET /members/:id pour le détail d'un membre. */
router.get(
  "/:id",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.authorize("ADMIN", "LIBRARIAN"),
  middlewares.validate(validators.memberIdSchema, "params"),
  controllers.getMemberById,
);

/** Déclare POST /members pour la création d'un membre. */
router.post(
  "/",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.authorize("ADMIN", "LIBRARIAN"),
  middlewares.validate(validators.memberCreateSchema),
  controllers.createMember,
);

/** Déclare PATCH /members/:id pour la mise à jour partielle d'un membre. */
router.patch(
  "/:id",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.authorize("ADMIN", "LIBRARIAN"),
  middlewares.validate(validators.memberIdSchema, "params"),
  middlewares.validate(validators.memberUpdateSchema),
  controllers.updateMember,
);

/** Déclare PATCH /members/:id/status pour suspendre ou réactiver un membre. */
router.patch(
  "/:id/status",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.authorize("ADMIN", "LIBRARIAN"),
  middlewares.validate(validators.memberIdSchema, "params"),
  middlewares.validate(validators.memberStatusSchema),
  controllers.updateMemberStatus,
);

/** Déclare DELETE /members/:id pour la suppression d'un membre. */
router.delete(
  "/:id",
  middlewares.authenticate,
  middlewares.verifyUserExists,
  middlewares.verifySession,
  middlewares.authorize("ADMIN", "LIBRARIAN"),
  middlewares.validate(validators.memberIdSchema, "params"),
  controllers.deleteMember,
);

module.exports = router;
