const express = require('express');
const request = require('supertest');

const middlewares = require('../../../src/middlewares');
const errors = require('../../../src/errors');

const buildApp = (options) => {
    const app = express();

    app.get('/limited', middlewares.createRateLimiter(options), (req, res) => res.json({ ok: true }));

    app.use((err, req, res, next) => {
        res.status(err.statusCode || 500).json({
            errorCode: err.errorCode,
            message: err.message,
        });
    });

    return app;
};

describe('middlewares/rateLimit.middleware', () => {
    it('laisse passer les requêtes sous la limite puis répond 429 au-delà', async () => {
        // Arrange
        const app = buildApp({ windowMs: 60 * 1000, limit: 2 });

        // Act
        const first = await request(app).get('/limited');
        const second = await request(app).get('/limited');
        const third = await request(app).get('/limited');

        // Assert
        expect(first.status).toBe(200);
        expect(second.status).toBe(200);
        expect(third.status).toBe(429);
        expect(third.body).toEqual({
            errorCode: errors.ERROR_CODES.TOO_MANY_REQUESTS,
            message: 'Trop de requêtes. Veuillez réessayer plus tard.',
        });
    });

    it('expose un limiteur configuré pour les routes OTP', () => {
        // Act & Assert
        expect(typeof middlewares.authOtpRateLimiter).toBe('function');
    });
});
