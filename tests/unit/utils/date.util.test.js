const dateUtil = require('../../../src/utils/date.util');

describe('utils/date.util', () => {
    it('ajoute le nombre de minutes demandé sans muter la date d’origine', () => {
        // Arrange
        const date = new Date('2026-12-17T12:00:00.000Z');

        // Act
        const result = dateUtil.addMinutes(date, 10);

        // Assert
        expect(result.toISOString()).toBe('2026-12-17T12:10:00.000Z');
        expect(date.toISOString()).toBe('2026-12-17T12:00:00.000Z');
        expect(result).not.toBe(date);
    });
});
