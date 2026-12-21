const express = require('express');

/**
 * Routeur racine de l'API.
 *
 * Les routeurs de domaine seront montés ici, par exemple :
 *   router.use('/books', require('./book.routes'));
 *   router.use('/members', require('./member.routes'));
 *   router.use('/loans', require('./loan.routes'));
 *
 * Une route déclare uniquement : chemin + middlewares + contrôleur.
 * Aucune logique métier ici.
 */
const router = express.Router();

// Routes du domaine auth, montées sous /api/v1/auth par app.js.
router.use('/auth', require('./auth.routes'));

module.exports = router;
