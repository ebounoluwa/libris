/**
 * Registre des providers email disponibles.
 */

const smtp = require('./smtp.provider');
const brevo = require('./brevo.provider');

// Providers utilisables en développement et en production.
const providers = { smtp, brevo };

// Provider factice enregistré uniquement sous NODE_ENV=test pour espionner les envois.
if (process.env.NODE_ENV === 'test') {
    providers.fake = require('../../../../tests/fakes/fake.provider');
}

module.exports = providers;
