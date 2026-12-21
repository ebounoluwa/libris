const express = require('express');

const middlewares = require('../middlewares');
const validators = require('../validators');
const controllers = require('../controllers');

const router = express.Router();

/** Déclare POST /auth/register et le branche sur le contrôleur auth. */
router.post('/register', middlewares.validate(validators.authRegisterSchema), controllers.registerUser);

module.exports = router;
