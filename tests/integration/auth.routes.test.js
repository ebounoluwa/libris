const request = require('supertest');
const argon2 = require('argon2');

const app = require('../../src/app');
const repositories = require('../../src/repositories');
const { prisma } = require('../../lib/prisma');
const { uniqueEmail, buildRegisterPayload } = require('../fixtures/users.fixture');
const { deleteUsers } = require('../helpers/db.helper');
const fakeProvider = require('../fakes/fake.provider');

const register = (overrides = {}) => request(app).post('/api/v1/auth/register').send(buildRegisterPayload(overrides));
const verifyEmail = (payload) => request(app).post('/api/v1/auth/verify-email').send(payload);
const resendOtp = (payload) => request(app).post('/api/v1/auth/resend-otp').send(payload);

const extractLastVerificationCode = () => {
    const emailSent = fakeProvider.sent[fakeProvider.sent.length - 1];
    return emailSent.html.match(/>(\d{6})<\/p>/)[1];
};

describe('API intégration (Neon dev)', () => {
    const createdIds = [];

    const cleanup = async () => {
        await deleteUsers(createdIds);
    };

    beforeEach(() => {
        fakeProvider.reset();
    });

    afterEach(cleanup);

    afterAll(async () => {
        await cleanup();
        await prisma.$disconnect();
    });

    it('crée un utilisateur et renvoie la projection publique', async () => {
        // Arrange
        const email = uniqueEmail();

        // Act
        const res = await register({ email });

        // Assert
        expect(res.status).toBe(201);
        expect(res.body).toMatchObject({
            success: true,
            statusCode: 201,
            data: { email, name: 'Alice' },
        });
        expect(res.body.data.id).toBeDefined();
        expect(res.body.data).not.toHaveProperty('passwordHash');
        createdIds.push(res.body.data.id);
    });

    it('génère et envoie un code de vérification email à l’inscription', async () => {
        // Arrange
        const email = uniqueEmail();

        // Act
        const res = await register({ email });
        createdIds.push(res.body.data.id);

        // Assert
        expect(res.status).toBe(201);
        expect(res.body).toMatchObject({
            success: true,
            statusCode: 201,
            data: { email },
        });
        expect(res.body.data).not.toHaveProperty('verificationCode');

        const otp = await prisma.otpCode.findFirst({ where: { userId: res.body.data.id } });
        expect(otp).not.toBeNull();
        expect(otp).toMatchObject({
            purpose: 'EMAIL_VERIFICATION',
            attempts: 0,
            consumedAt: null,
        });
        expect(otp.expiresAt.getTime()).toBeGreaterThan(Date.now());

        expect(fakeProvider.sent).toHaveLength(1);
        const emailSent = fakeProvider.sent[0];
        expect(emailSent.to).toBe(email);
        expect(emailSent.subject).toBe('Votre code de vérification');

        const match = emailSent.html.match(/>(\d{6})<\/p>/);
        expect(match).not.toBeNull();
        const code = match[1];
        expect(otp.codeHash).not.toBe(code);
        await expect(argon2.verify(otp.codeHash, code)).resolves.toBe(true);
    });

    it('conserve la réponse 201 si l’envoi de l’email échoue', async () => {
        // Arrange
        jest.spyOn(console, 'error').mockImplementation(() => {});
        jest.spyOn(fakeProvider, 'sendMail').mockRejectedValue(new Error('smtp down'));

        // Act
        const res = await register({ email: uniqueEmail() });
        createdIds.push(res.body.data.id);

        // Assert
        expect(res.status).toBe(201);
        expect(res.body).toMatchObject({
            success: true,
            statusCode: 201,
        });
        expect(res.body).not.toHaveProperty('emailSent');
    });

    it('refuse un email déjà utilisé (409)', async () => {
        // Arrange
        const email = uniqueEmail();
        const first = await register({ email });
        createdIds.push(first.body.data.id);

        // Act
        const res = await register({ email, name: 'Bob' });

        // Assert
        expect(res.status).toBe(409);
        expect(res.body).toMatchObject({ success: false, statusCode: 409 });
    });

    it('refuse un payload invalide (400)', async () => {
        // Act
        const res = await register({
            name: 'A',
            email: 'pas-un-email',
            password: '123',
        });

        // Assert
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.statusCode).toBe(400);
    });

    it('renvoie 500 si une dépendance échoue', async () => {
        // Arrange
        jest.spyOn(repositories, 'createUser').mockRejectedValue(new Error('boom'));

        // Act
        const res = await register({ email: uniqueEmail() });

        // Assert
        expect(res.status).toBe(500);
        expect(res.body).toMatchObject({
            success: false,
            statusCode: 500,
            data: null,
        });
    });

    describe('POST /api/v1/auth/verify-email', () => {
        it('vérifie l’email avec le code reçu et consomme le code (200)', async () => {
            // Arrange
            const email = uniqueEmail();
            const registered = await register({ email });
            createdIds.push(registered.body.data.id);
            const code = extractLastVerificationCode();

            // Act
            const res = await verifyEmail({ email, code });

            // Assert
            expect(registered.body.data.emailVerified).toBe(false);
            expect(res.status).toBe(200);
            expect(res.body).toMatchObject({
                success: true,
                statusCode: 200,
                message: 'Adresse email vérifiée avec succès.',
                data: { id: registered.body.data.id, email, emailVerified: true },
            });
            expect(res.body.data).not.toHaveProperty('passwordHash');

            const user = await prisma.user.findUnique({ where: { email } });
            const otp = await prisma.otpCode.findFirst({ where: { userId: registered.body.data.id } });
            expect(user.emailVerified).toBe(true);
            expect(otp.consumedAt).not.toBeNull();
        });

        it('refuse un code incorrect et incrémente les tentatives (400)', async () => {
            // Arrange
            const email = uniqueEmail();
            const registered = await register({ email });
            createdIds.push(registered.body.data.id);
            const code = extractLastVerificationCode();
            const wrongCode = code === '000000' ? '111111' : '000000';

            // Act
            const res = await verifyEmail({ email, code: wrongCode });

            // Assert
            expect(res.status).toBe(400);
            expect(res.body).toMatchObject({
                success: false,
                statusCode: 400,
                message: 'Code de vérification invalide.',
                data: null,
            });

            const user = await prisma.user.findUnique({ where: { email } });
            const otp = await prisma.otpCode.findFirst({ where: { userId: registered.body.data.id } });
            expect(user.emailVerified).toBe(false);
            expect(otp.attempts).toBe(1);
            expect(otp.consumedAt).toBeNull();
        });

        it('refuse un email inconnu (400)', async () => {
            // Act
            const res = await verifyEmail({ email: uniqueEmail(), code: '001234' });

            // Assert
            expect(res.status).toBe(400);
            expect(res.body).toMatchObject({
                success: false,
                statusCode: 400,
                message: 'Code de vérification invalide.',
            });
        });

        it('refuse un code expiré (400)', async () => {
            // Arrange
            const email = uniqueEmail();
            const registered = await register({ email });
            createdIds.push(registered.body.data.id);
            const code = extractLastVerificationCode();
            await prisma.otpCode.updateMany({
                where: { userId: registered.body.data.id },
                data: { expiresAt: new Date(Date.now() - 1000) },
            });

            // Act
            const res = await verifyEmail({ email, code });

            // Assert
            expect(res.status).toBe(400);
            expect(res.body).toMatchObject({
                success: false,
                statusCode: 400,
                message: 'Code de vérification expiré.',
            });

            const user = await prisma.user.findUnique({ where: { email } });
            expect(user.emailVerified).toBe(false);
        });

        it('refuse après le nombre maximal de tentatives (429)', async () => {
            // Arrange
            const config = require('../../src/config');
            const email = uniqueEmail();
            const registered = await register({ email });
            createdIds.push(registered.body.data.id);
            await prisma.otpCode.updateMany({
                where: { userId: registered.body.data.id },
                data: { attempts: config.otp.maxAttempts - 1 },
            });

            // Act
            const res = await verifyEmail({ email, code: '000000' });

            // Assert
            expect(res.status).toBe(429);
            expect(res.body).toMatchObject({
                success: false,
                statusCode: 429,
                message: 'Nombre maximal de tentatives de vérification atteint.',
            });
        });

        it('refuse un code déjà consommé (400)', async () => {
            // Arrange
            const email = uniqueEmail();
            const registered = await register({ email });
            createdIds.push(registered.body.data.id);
            const code = extractLastVerificationCode();
            await verifyEmail({ email, code });

            // Act
            const res = await verifyEmail({ email, code });

            // Assert
            expect(res.status).toBe(400);
            expect(res.body).toMatchObject({
                success: false,
                statusCode: 400,
                message: 'Code de vérification invalide.',
            });
        });

        it('refuse un payload invalide (400)', async () => {
            // Act
            const res = await verifyEmail({ email: 'pas-un-email', code: '12' });

            // Assert
            expect(res.status).toBe(400);
            expect(res.body).toMatchObject({ success: false, statusCode: 400 });
        });
    });

    describe('POST /api/v1/auth/resend-otp', () => {
        const genericMessage =
            'Si un compte non vérifié existe pour cette adresse, un nouveau code de vérification a été envoyé.';

        it('invalide l’ancien code et envoie un nouveau code pour un compte non vérifié (200)', async () => {
            // Arrange
            const email = uniqueEmail();
            const registered = await register({ email });
            createdIds.push(registered.body.data.id);
            const oldCode = extractLastVerificationCode();

            // Act
            const res = await resendOtp({ email });

            // Assert
            expect(res.status).toBe(200);
            expect(res.body).toEqual({
                success: true,
                statusCode: 200,
                message: genericMessage,
                data: null,
            });
            expect(fakeProvider.sent).toHaveLength(2);

            const otps = await prisma.otpCode.findMany({
                where: { userId: registered.body.data.id },
                orderBy: { createdAt: 'asc' },
            });
            expect(otps).toHaveLength(2);
            expect(otps[0].consumedAt).not.toBeNull();
            expect(otps[1].consumedAt).toBeNull();
            expect(otps[0].id).not.toBe(otps[1].id);

            const newCode = extractLastVerificationCode();
            const verification = await verifyEmail({ email, code: newCode });

            expect(verification.status).toBe(200);
            expect(oldCode).toHaveLength(6);
        });

        it('répond de façon générique pour un email inconnu sans envoyer d’email (200)', async () => {
            // Act
            const res = await resendOtp({ email: uniqueEmail() });

            // Assert
            expect(res.status).toBe(200);
            expect(res.body).toEqual({
                success: true,
                statusCode: 200,
                message: genericMessage,
                data: null,
            });
            expect(fakeProvider.sent).toHaveLength(0);
        });

        it('répond de façon générique pour un compte déjà vérifié sans nouvel email (200)', async () => {
            // Arrange
            const email = uniqueEmail();
            const registered = await register({ email });
            createdIds.push(registered.body.data.id);
            const code = extractLastVerificationCode();
            await verifyEmail({ email, code });
            fakeProvider.reset();

            // Act
            const res = await resendOtp({ email });

            // Assert
            expect(res.status).toBe(200);
            expect(res.body).toMatchObject({
                success: true,
                statusCode: 200,
                message: genericMessage,
                data: null,
            });
            expect(fakeProvider.sent).toHaveLength(0);

            const otps = await prisma.otpCode.findMany({ where: { userId: registered.body.data.id } });
            expect(otps).toHaveLength(1);
        });

        it('refuse un payload invalide (400)', async () => {
            // Act
            const res = await resendOtp({ email: 'pas-un-email' });

            // Assert
            expect(res.status).toBe(400);
            expect(res.body).toMatchObject({ success: false, statusCode: 400 });
        });
    });

    describe('Rate limiting des routes publiques auth', () => {
        it('expose les en-têtes de rate limiting sur inscription et routes OTP', async () => {
            // Act
            const responses = [
                await register({ email: 'pas-un-email' }),
                await verifyEmail({ email: 'pas-un-email', code: '12' }),
                await resendOtp({ email: 'pas-un-email' }),
            ];

            // Assert
            for (const res of responses) {
                expect(res.status).toBe(400);
                expect(res.headers['ratelimit-policy']).toEqual(expect.any(String));
                expect(res.headers.ratelimit).toEqual(expect.any(String));
            }
        });
    });
});
