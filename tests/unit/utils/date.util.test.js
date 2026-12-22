const dateUtil = require("../../../src/utils/date.util");

describe("utils/date.util", () => {
  it("ajoute le nombre de minutes demandé sans muter la date d’origine", () => {
    // Arrange
    const date = new Date("2026-12-17T12:00:00.000Z");

    // Act
    const result = dateUtil.addMinutes(date, 10);

    // Assert
    expect(result.toISOString()).toBe("2026-12-17T12:10:00.000Z");
    expect(result).not.toBe(date);
    expect(date.toISOString()).toBe("2026-12-17T12:00:00.000Z");
  });

  it("ajoute une durée à une date sans muter la date d’origine", () => {
    // Arrange
    const date = new Date("2026-12-17T12:00:00.000Z");

    // Act
    const result = dateUtil.addDuration(date, "12h");

    // Assert
    expect(result.toISOString()).toBe("2026-12-18T00:00:00.000Z");
    expect(result).not.toBe(date);
    expect(date.toISOString()).toBe("2026-12-17T12:00:00.000Z");
  });

  it.each([
    ["500ms", 500],
    ["30s", 30000],
    ["15m", 900000],
    ["2h", 7200000],
    ["7d", 604800000],
    ["1w", 604800000],
    [3600, 3600000],
  ])("convertit la durée %p en millisecondes", (duration, expected) => {
    // Act & Assert
    expect(dateUtil.durationToMilliseconds(duration)).toBe(expected);
  });

  it.each(["", "7", "jour", null, undefined])(
    "refuse la durée invalide %p",
    (duration) => {
      // Act & Assert
      expect(() => dateUtil.durationToMilliseconds(duration)).toThrow(
        /Durée invalide/,
      );
    },
  );
});
