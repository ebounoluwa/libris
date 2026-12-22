const views = require('../../../src/views');

describe('views/user.view', () => {
    it('expose la projection publique sans champs sensibles', () => {
        // Assert
        expect(views.USER_PUBLIC_VIEW).toMatchObject({
            id: true,
            name: true,
            email: true,
            role: true,
            emailVerified: true,
        });
        expect(views.USER_PUBLIC_VIEW).not.toHaveProperty('passwordHash');
        expect(views.USER_PUBLIC_VIEW).not.toHaveProperty('tokenVersion');
    });

    it('ajoute les champs d’authentification dans USER_AUTH_VIEW', () => {
        // Assert
        expect(views.USER_AUTH_VIEW).toEqual({
            ...views.USER_PUBLIC_VIEW,
            passwordHash: true,
            tokenVersion: true,
        });
    });
});
