const builders = require('../../../src/builders');

describe('builders/user.builder', () => {
    it('assemble le payload de création attendu', () => {
        // Arrange
        const input = {
            name: 'Alice',
            email: 'alice@example.com',
            passwordHash: 'hashed',
            extra: 'ignoré',
        };

        // Act
        const payload = builders.buildUserCreatePayload(input);

        // Assert
        expect(payload).toEqual({
            name: 'Alice',
            email: 'alice@example.com',
            passwordHash: 'hashed',
        });
        expect(payload).not.toHaveProperty('extra');
    });

    it('assemble le payload de validation de l’email', () => {
        // Arrange
        const consumedAt = new Date('2026-12-21T12:00:00.000Z');
        const input = { otpCodeId: 'otp-1', userId: 'user-1', consumedAt };

        // Act
        const payload = builders.buildEmailVerificationPayload(input);

        // Assert
        expect(payload).toEqual(input);
    });
});
