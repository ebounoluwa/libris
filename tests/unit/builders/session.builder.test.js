const builders = require("../../../src/builders");

describe("builders/session.builder", () => {
  it("assemble le payload de création d’une session", () => {
    // Arrange
    const expiresAt = new Date("2026-12-22T12:00:00.000Z");
    const input = {
      sessionIdHash: "hash",
      userId: "user-1",
      expiresAt,
    };

    // Act
    const payload = builders.buildSessionData(input);

    // Assert
    expect(payload).toEqual(input);
  });

  it("assemble le payload de révocation avec la date courante", () => {
    // Arrange
    jest.useFakeTimers().setSystemTime(new Date("2026-12-22T12:00:00.000Z"));

    // Act
    const payload = builders.buildSessionRevokedData();

    // Assert
    expect(payload).toEqual({
      revokedAt: new Date("2026-12-22T12:00:00.000Z"),
    });

    jest.useRealTimers();
  });
});
