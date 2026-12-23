const { MEMBER_STATUS } = require("../../../src/constants");
const {
  memberCreateSchema,
  memberUpdateSchema,
  memberStatusSchema,
  memberListQuerySchema,
  memberIdSchema,
} = require("../../../src/validators");

describe("validators/member.validator — création", () => {
  const validBody = {
    name: "  Grace Hopper  ",
    email: "  Grace.Hopper@Example.COM  ",
    phone: "  +33 1 23 45 67 89  ",
  };

  it("accepte un corps valide et normalise name/email/phone", () => {
    // Act
    const { error, value } = memberCreateSchema.validate(validBody);

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({
      name: "Grace Hopper",
      email: "grace.hopper@example.com",
      phone: "+33 1 23 45 67 89",
    });
  });

  it("accepte un corps sans téléphone", () => {
    // Arrange
    const body = { name: "Grace Hopper", email: "grace@example.com" };

    // Act
    const { error, value } = memberCreateSchema.validate(body);

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual(body);
  });

  it.each(["name", "email"])("refuse un corps sans %s", (field) => {
    // Arrange
    const body = { ...validBody };
    delete body[field];

    // Act
    const { error } = memberCreateSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });

  it.each([
    ["un nom vide", { name: "   " }],
    ["un nom trop court", { name: "A" }],
    ["un nom trop long", { name: "a".repeat(101) }],
    ["un email vide", { email: "   " }],
    ["un email invalide", { email: "grace@" }],
    ["un téléphone trop court", { phone: "12345" }],
    ["un téléphone trop long", { phone: "1".repeat(21) }],
    ["un téléphone avec lettre", { phone: "06AB123456" }],
    ["un téléphone avec un symbole interdit", { phone: "06.12.34.56" }],
    ["un téléphone vide", { phone: "   " }],
    ["un téléphone null", { phone: null }],
  ])("refuse %s", (_label, overrides) => {
    // Act
    const { error } = memberCreateSchema.validate({
      ...validBody,
      ...overrides,
    });

    // Assert
    expect(error).toBeDefined();
  });

  it("refuse un corps non-objet", () => {
    // Act
    const { error } = memberCreateSchema.validate(null);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/member.validator — mise à jour", () => {
  it("accepte une mise à jour partielle et normalise les champs fournis", () => {
    // Act
    const { error, value } = memberUpdateSchema.validate({
      name: "  Alan Turing  ",
      email: "  Alan.Turing@Example.COM ",
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({
      name: "Alan Turing",
      email: "alan.turing@example.com",
    });
  });

  it("accepte phone: null pour effacer le téléphone", () => {
    // Act
    const { error, value } = memberUpdateSchema.validate({ phone: null });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ phone: null });
  });

  it("refuse un corps de mise à jour vide", () => {
    // Act
    const { error, value } = memberUpdateSchema.validate({});

    // Assert
    expect(error).toBeDefined();
    expect(error.details[0].message).toBe(
      "Au moins un champ doit être fourni pour la mise à jour.",
    );
    expect(value).toEqual({});
  });

  it.each([
    ["un nom trop court", { name: "A" }],
    ["un nom trop long", { name: "a".repeat(101) }],
    ["un email invalide", { email: "not-an-email" }],
    ["un téléphone trop court", { phone: "12345" }],
    ["un téléphone trop long", { phone: "1".repeat(21) }],
    ["un téléphone invalide", { phone: "06.12.34.56" }],
  ])("refuse %s", (_label, body) => {
    // Act
    const { error } = memberUpdateSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/member.validator — statut", () => {
  it.each([MEMBER_STATUS.ACTIVE, MEMBER_STATUS.SUSPENDED])(
    "accepte le statut %s",
    (status) => {
      // Act
      const { error, value } = memberStatusSchema.validate({ status });

      // Assert
      expect(error).toBeUndefined();
      expect(value).toEqual({ status });
    },
  );

  it.each([
    ["un statut absent", {}],
    ["un statut vide", { status: "" }],
    ["un statut inconnu", { status: "DELETED" }],
    ["un statut en minuscule", { status: "active" }],
    ["un statut non textuel", { status: 1 }],
  ])("refuse %s", (_label, body) => {
    // Act
    const { error } = memberStatusSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/member.validator — liste", () => {
  it("applique les valeurs par défaut page et limit", () => {
    // Act
    const { error, value } = memberListQuerySchema.validate({});

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ page: 1, limit: 20 });
  });

  it("convertit les paramètres de query et nettoie search", () => {
    // Act
    const { error, value } = memberListQuerySchema.validate({
      page: "2",
      limit: "50",
      search: "  grace  ",
      status: MEMBER_STATUS.SUSPENDED,
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 2,
      limit: 50,
      search: "grace",
      status: MEMBER_STATUS.SUSPENDED,
    });
  });

  it("accepte un filtre status ACTIVE et une recherche vide", () => {
    // Act
    const { error, value } = memberListQuerySchema.validate({
      status: MEMBER_STATUS.ACTIVE,
      search: "",
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value.status).toBe(MEMBER_STATUS.ACTIVE);
    expect(value.search).toBe("");
  });

  it.each([
    ["page à 0", { page: 0 }],
    ["page non entière", { page: 1.5 }],
    ["page non numérique", { page: "abc" }],
    ["limit à 0", { limit: 0 }],
    ["limit au-dessus de 100", { limit: 101 }],
    ["limit non entière", { limit: 2.5 }],
    ["status inconnu", { status: "DELETED" }],
    ["status en minuscule", { status: "active" }],
    ["search non textuelle", { search: 42 }],
  ])("refuse %s", (_label, query) => {
    // Act
    const { error } = memberListQuerySchema.validate(query);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/member.validator — identifiant", () => {
  const validId = "550e8400-e29b-41d4-a716-446655440000";

  it("accepte un UUID valide", () => {
    // Act
    const { error, value } = memberIdSchema.validate({ id: validId });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ id: validId });
  });

  it.each([
    ["un identifiant absent", {}],
    ["un identifiant vide", { id: "" }],
    ["un identifiant non UUID", { id: "not-a-uuid" }],
    ["un UUID non v4", { id: "550e8400-e29b-11d4-a716-446655440000" }],
    ["un identifiant non textuel", { id: 123 }],
  ])("refuse %s", (_label, params) => {
    // Act
    const { error } = memberIdSchema.validate(params);

    // Assert
    expect(error).toBeDefined();
  });
});
