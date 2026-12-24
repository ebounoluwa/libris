const dateUtil = require("../../../src/utils/date.util");

describe("utils/date.util", () => {
  it("ajoute le nombre de minutes demandé sans muter la date d'origine", () => {
    // Arrange
    const date = new Date("2026-12-17T12:00:00.000Z");

    // Act
    const result = dateUtil.addMinutes(date, 10);

    // Assert
    expect(result.toISOString()).toBe("2026-12-17T12:10:00.000Z");
    expect(result).not.toBe(date);
    expect(date.toISOString()).toBe("2026-12-17T12:00:00.000Z");
  });

  it("ajoute une durée à une date sans muter la date d'origine", () => {
    // Arrange
    const date = new Date("2026-12-17T12:00:00.000Z");

    // Act
    const result = dateUtil.addDuration(date, "12h");

    // Assert
    expect(result.toISOString()).toBe("2026-12-18T00:00:00.000Z");
    expect(result).not.toBe(date);
    expect(date.toISOString()).toBe("2026-12-17T12:00:00.000Z");
  });

  it("formate une date en français", () => {
    // Arrange
    const date = new Date("2026-12-17T12:00:00.000Z");

    // Act
    const result = dateUtil.formatDateFR(date);

    // Assert
    expect(result).toBe("17 décembre 2026");
  });

  it("calcule une date d'expiration à partir d'une durée", () => {
    // Arrange
    const now = Date.now();

    // Act
    const result = dateUtil.getExpirationDate("15m");

    // Assert
    const expected = new Date(now + 15 * 60 * 1000);
    expect(Math.abs(result - expected)).toBeLessThan(100);
  });

  it("retourne la durée en millisecondes", () => {
    // Act & Assert
    expect(dateUtil.getDurationInMs("15m")).toBe(900000);
    expect(dateUtil.getDurationInMs("2h")).toBe(7200000);
    expect(dateUtil.getDurationInMs("7d")).toBe(604800000);
  });

  it("retourne la date avant une durée", () => {
    // Arrange
    const now = Date.now();

    // Act
    const result = dateUtil.getDateBeforeDuration("15m");

    // Assert
    const expected = new Date(now - 15 * 60 * 1000);
    expect(Math.abs(result - expected)).toBeLessThan(100);
  });

  it("ajoute des jours à une date sans muter la date d'origine", () => {
    // Arrange
    const date = new Date("2026-12-17T12:00:00.000Z");

    // Act
    const result = dateUtil.addDays(date, 14);

    // Assert
    expect(result.toISOString()).toBe("2026-12-31T12:00:00.000Z");
    expect(result).not.toBe(date);
    expect(date.toISOString()).toBe("2026-12-17T12:00:00.000Z");
  });

  it("calcule une différence en jours arrondie au jour supérieur", () => {
    // Arrange
    const dueAt = new Date("2026-12-17T12:00:00.000Z");

    // Act & Assert
    expect(
      dateUtil.diffInDaysCeil(new Date("2026-12-17T12:00:00.000Z"), dueAt),
    ).toBe(0);
    expect(
      dateUtil.diffInDaysCeil(new Date("2026-12-17T12:00:01.000Z"), dueAt),
    ).toBe(1);
    expect(
      dateUtil.diffInDaysCeil(new Date("2026-12-18T12:00:00.000Z"), dueAt),
    ).toBe(1);
    expect(
      dateUtil.diffInDaysCeil(new Date("2026-12-18T12:00:01.000Z"), dueAt),
    ).toBe(2);
  });
});
