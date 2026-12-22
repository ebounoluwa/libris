const argon2 = require('argon2');

const { prisma } = require('../../lib/prisma');
const { seedAdmin, parseAdminConfig } = require('../../prisma/seed');
const repositories = require('../../src/repositories');
const views = require('../../src/views');
const { uniqueEmail } = require('../fixtures/users.fixture');
const { deleteUsers } = require('../helpers/db.helper');

describe('prisma/seed (intégration)', () => {
    const createdIds = [];

    const buildSeedEnv = (overrides = {}) => ({
        ADMIN_EMAIL: uniqueEmail('admin'),
        ADMIN_PASSWORD: 'secret-admin',
        ADMIN_NAME: 'Admin Test',
        ...overrides,
    });

    afterEach(async () => {
        await deleteUsers(createdIds);
    });

    afterAll(async () => {
        await prisma.$disconnect();
    });

    it('crée un compte ADMIN vérifié avec un mot de passe haché', async () => {
        // Arrange
        const env = buildSeedEnv();

        // Act
        const result = await seedAdmin(env);
        createdIds.push(result.user.id);

        // Assert
        expect(result.created).toBe(true);
        expect(result.user).toMatchObject({
            name: 'Admin Test',
            email: env.ADMIN_EMAIL,
            role: 'ADMIN',
            emailVerified: true,
        });

        const user = await repositories.findUserByEmail(env.ADMIN_EMAIL, views.USER_AUTH_VIEW);
        expect(user).toMatchObject({ role: 'ADMIN', emailVerified: true, tokenVersion: 0 });
        expect(user.passwordHash).not.toBe(env.ADMIN_PASSWORD);
        await expect(argon2.verify(user.passwordHash, env.ADMIN_PASSWORD)).resolves.toBe(true);
    });

    it('est idempotent et ne modifie pas un compte admin déjà existant', async () => {
        // Arrange
        const env = buildSeedEnv();
        const first = await seedAdmin(env);
        createdIds.push(first.user.id);
        const existing = await repositories.findUserByEmail(env.ADMIN_EMAIL, views.USER_AUTH_VIEW);

        // Act
        const second = await seedAdmin({
            ...env,
            ADMIN_NAME: 'Autre Nom',
            ADMIN_PASSWORD: 'autre-mot-de-passe',
        });

        // Assert
        expect(second.created).toBe(false);
        expect(second.user.id).toBe(first.user.id);
        expect(second.user.name).toBe(first.user.name);

        const after = await repositories.findUserByEmail(env.ADMIN_EMAIL, views.USER_AUTH_VIEW);
        expect(after.name).toBe(existing.name);
        expect(after.passwordHash).toBe(existing.passwordHash);
        const count = await prisma.user.count({ where: { email: env.ADMIN_EMAIL } });
        expect(count).toBe(1);
    });

    it('applique le nom administrateur par défaut', () => {
        // Arrange
        const env = { ADMIN_EMAIL: 'admin@example.com', ADMIN_PASSWORD: 'secret-admin' };

        // Act
        const config = parseAdminConfig(env);

        // Assert
        expect(config).toEqual({
            email: 'admin@example.com',
            password: 'secret-admin',
            name: 'Administrateur',
        });
    });

    it.each([
        ['ADMIN_EMAIL absent', { ADMIN_EMAIL: undefined }],
        ['ADMIN_EMAIL invalide', { ADMIN_EMAIL: 'pas-un-email' }],
        ['ADMIN_PASSWORD absent', { ADMIN_PASSWORD: undefined }],
        ['ADMIN_PASSWORD trop court', { ADMIN_PASSWORD: 'court' }],
    ])('refuse le seed si %s', async (_label, overrides) => {
        // Arrange
        const env = buildSeedEnv(overrides);

        // Act & Assert
        await expect(seedAdmin(env)).rejects.toThrow(/Configuration du seed invalide/);
    });
});
