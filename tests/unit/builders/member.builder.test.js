const { MEMBER_STATUS } = require("../../../src/constants");
const builders = require("../../../src/builders");

describe("builders/member.builder", () => {
  it("assemble le payload de création avec le statut ACTIVE et sans champ inconnu", () => {
    // Arrange
    const input = {
      name: "Grace Hopper",
      email: "grace@example.com",
      phone: "+33123456789",
      status: MEMBER_STATUS.SUSPENDED,
      extra: "ignoré",
    };

    // Act
    const payload = builders.buildMemberCreatePayload(input);

    // Assert
    expect(payload).toEqual({
      name: "Grace Hopper",
      email: "grace@example.com",
      phone: "+33123456789",
      status: MEMBER_STATUS.ACTIVE,
    });
    expect(payload).not.toHaveProperty("extra");
  });

  it("accepte un payload de création sans téléphone", () => {
    // Arrange
    const input = { name: "Alan Turing", email: "alan@example.com" };

    // Act
    const payload = builders.buildMemberCreatePayload(input);

    // Assert
    expect(payload).toEqual({
      name: "Alan Turing",
      email: "alan@example.com",
      phone: undefined,
      status: MEMBER_STATUS.ACTIVE,
    });
  });

  it("assemble le payload de mise à jour partielle avec les valeurs fournies", () => {
    // Arrange
    const input = {
      name: "Alan Turing",
      email: "alan@example.com",
      extra: "ignoré",
    };

    // Act
    const payload = builders.buildMemberUpdatePayload(input);

    // Assert
    expect(payload).toEqual({
      name: "Alan Turing",
      email: "alan@example.com",
    });
    expect(payload.phone).toBeUndefined();
    expect(payload).not.toHaveProperty("extra");
  });

  it("conserve phone: null pour effacer le téléphone", () => {
    // Act
    const payload = builders.buildMemberUpdatePayload({ phone: null });

    // Assert
    expect(payload).toEqual({ phone: null });
    expect(payload).toHaveProperty("phone", null);
    expect(payload.name).toBeUndefined();
    expect(payload.email).toBeUndefined();
  });
});
