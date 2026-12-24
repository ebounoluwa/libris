const {
  authRegisterSchema,
  authVerifyEmailSchema,
  authResendOtpSchema,
  authLoginSchema,
  authChangePasswordSchema,
  authForgotPasswordSchema,
  authVerifyResetCodeSchema,
  authResetPasswordSchema,
} = require("../../../src/validators");

describe("validators/auth.validator", () => {
  const validBody = {
    name: "  Alice  ",
    email: "  ALICE@Example.COM ",
    password: "Secret123!",
  };

  it("accepte un corps valide et normalise name/email", () => {
    // Act
    const { error, value } = authRegisterSchema.validate(validBody);

    // Assert
    expect(error).toBeUndefined();
    expect(value.name).toBe("Alice");
    expect(value.email).toBe("alice@example.com");
  });

  it.each(["name", "email", "password"])("refuse un corps sans %s", (field) => {
    // Arrange
    const body = { ...validBody };
    delete body[field];

    // Act
    const { error } = authRegisterSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });

  it.each([
    ["un nom trop court", { name: "A" }],
    ["un nom trop long", { name: "a".repeat(101) }],
    ["un email invalide", { email: "pas-un-email" }],
    ["un mot de passe trop court", { password: "short" }],
    ["un mot de passe sans majuscule", { password: "secret123!" }],
    ["un mot de passe sans minuscule", { password: "SECRET123!" }],
    ["un mot de passe sans chiffre", { password: "Secret!!!" }],
    ["un mot de passe sans caractère spécial", { password: "Secret123" }],
  ])("refuse %s", (_label, overrides) => {
    // Act
    const { error } = authRegisterSchema.validate({
      ...validBody,
      ...overrides,
    });

    // Assert
    expect(error).toBeDefined();
  });

  it("renvoie un message explicite quand la complexité du mot de passe est insuffisante", () => {
    // Act
    const { error } = authRegisterSchema.validate({
      ...validBody,
      password: "secret123",
    });

    // Assert
    expect(error.details[0].message).toBe(
      "Le mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.",
    );
  });

  it("refuse un corps non-objet", () => {
    // Act
    const { error } = authRegisterSchema.validate(null);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/auth.validator — vérification d’email", () => {
  const validBody = { email: "  ADA@Example.COM ", code: " 001234 " };

  it("accepte un corps valide et normalise email/code", () => {
    // Act
    const { error, value } = authVerifyEmailSchema.validate(validBody);

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ email: "ada@example.com", code: "001234" });
  });

  it.each(["email", "code"])("refuse un corps sans %s", (field) => {
    // Arrange
    const body = { ...validBody };
    delete body[field];

    // Act
    const { error } = authVerifyEmailSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });

  it.each([
    ["un email invalide", { email: "pas-un-email" }],
    ["un code trop court", { code: "123" }],
    ["un code trop long", { code: "1234567" }],
    ["un code non numérique", { code: "12AB56" }],
  ])("refuse %s", (_label, overrides) => {
    // Act
    const { error } = authVerifyEmailSchema.validate({
      ...validBody,
      ...overrides,
    });

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/auth.validator — renvoi du code", () => {
  it("accepte un email valide et le normalise", () => {
    // Act
    const { error, value } = authResendOtpSchema.validate({
      email: "  ADA@Example.COM ",
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ email: "ada@example.com" });
  });

  it.each([
    ["absent", {}],
    ["invalide", { email: "pas-un-email" }],
  ])("refuse un email %s", (_label, body) => {
    // Act
    const { error } = authResendOtpSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/auth.validator — changement de mot de passe", () => {
  const validBody = {
    currentPassword: " Secret123! ",
    newPassword: "Nouveau123!",
  };

  it("accepte un corps valide sans nettoyer les mots de passe", () => {
    // Act
    const { error, value } = authChangePasswordSchema.validate(validBody);

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual(validBody);
  });

  it.each(["currentPassword", "newPassword"])(
    "refuse un corps sans %s",
    (field) => {
      // Arrange
      const body = { ...validBody };
      delete body[field];

      // Act
      const { error } = authChangePasswordSchema.validate(body);

      // Assert
      expect(error).toBeDefined();
    },
  );

  it.each([
    ["un mot de passe actuel vide", { currentPassword: "" }],
    ["un nouveau mot de passe trop court", { newPassword: "short" }],
    ["un nouveau mot de passe sans majuscule", { newPassword: "secret123!" }],
    ["un nouveau mot de passe sans minuscule", { newPassword: "SECRET123!" }],
    ["un nouveau mot de passe sans chiffre", { newPassword: "Secret!!!" }],
    [
      "un nouveau mot de passe sans caractère spécial",
      { newPassword: "Secret123" },
    ],
  ])("refuse %s", (_label, overrides) => {
    // Act
    const { error } = authChangePasswordSchema.validate({
      ...validBody,
      ...overrides,
    });

    // Assert
    expect(error).toBeDefined();
  });

  it("renvoie un message explicite pour un nouveau mot de passe trop faible", () => {
    // Act
    const { error } = authChangePasswordSchema.validate({
      ...validBody,
      newPassword: "secret123!",
    });

    // Assert
    expect(error.details[0].message).toBe(
      "Le nouveau mot de passe doit contenir au moins une majuscule, une minuscule, un chiffre et un caractère spécial.",
    );
  });
});

describe("validators/auth.validator — mot de passe oublié", () => {
  it("accepte un email valide et le normalise", () => {
    // Act
    const { error, value } = authForgotPasswordSchema.validate({
      email: "  ADA@Example.COM ",
    });

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ email: "ada@example.com" });
  });

  it.each([
    ["absent", {}],
    ["invalide", { email: "pas-un-email" }],
  ])("refuse un email %s", (_label, body) => {
    // Act
    const { error } = authForgotPasswordSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/auth.validator — vérification du code de réinitialisation", () => {
  const validBody = { email: "  ADA@Example.COM ", code: " 001234 " };

  it("accepte un corps valide et normalise email/code", () => {
    // Act
    const { error, value } = authVerifyResetCodeSchema.validate(validBody);

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ email: "ada@example.com", code: "001234" });
  });

  it.each(["email", "code"])("refuse un corps sans %s", (field) => {
    // Arrange
    const body = { ...validBody };
    delete body[field];

    // Act
    const { error } = authVerifyResetCodeSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });

  it.each([
    ["un email invalide", { email: "pas-un-email" }],
    ["un code trop court", { code: "123" }],
    ["un code trop long", { code: "1234567" }],
    ["un code non numérique", { code: "12AB56" }],
  ])("refuse %s", (_label, overrides) => {
    // Act
    const { error } = authVerifyResetCodeSchema.validate({
      ...validBody,
      ...overrides,
    });

    // Assert
    expect(error).toBeDefined();
  });

  it("renvoie un message explicite pour un code mal formé", () => {
    // Act
    const { error } = authVerifyResetCodeSchema.validate({
      ...validBody,
      code: "12AB56",
    });

    // Assert
    expect(error.details[0].message).toBe(
      "Le code de réinitialisation doit contenir 6 chiffres.",
    );
  });
});

describe("validators/auth.validator — réinitialisation du mot de passe", () => {
  const validBody = {
    resetToken: "  token-opaque  ",
    newPassword: "Nouveau123!",
  };

  it("accepte un corps valide et nettoie le jeton sans toucher au mot de passe", () => {
    // Act
    const { error, value } = authResetPasswordSchema.validate(validBody);

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({
      resetToken: "token-opaque",
      newPassword: "Nouveau123!",
    });
  });

  it.each(["resetToken", "newPassword"])("refuse un corps sans %s", (field) => {
    // Arrange
    const body = { ...validBody };
    delete body[field];

    // Act
    const { error } = authResetPasswordSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });

  it("refuse un jeton vide avec un message explicite", () => {
    // Act
    const { error } = authResetPasswordSchema.validate({
      ...validBody,
      resetToken: "   ",
    });

    // Assert
    expect(error.details[0].message).toBe(
      "Le jeton de réinitialisation est requis.",
    );
  });

  it.each([
    ["un nouveau mot de passe trop court", { newPassword: "short" }],
    ["un nouveau mot de passe sans majuscule", { newPassword: "secret123!" }],
    ["un nouveau mot de passe sans minuscule", { newPassword: "SECRET123!" }],
    ["un nouveau mot de passe sans chiffre", { newPassword: "Secret!!!" }],
    [
      "un nouveau mot de passe sans caractère spécial",
      { newPassword: "Secret123" },
    ],
  ])("refuse %s", (_label, overrides) => {
    // Act
    const { error } = authResetPasswordSchema.validate({
      ...validBody,
      ...overrides,
    });

    // Assert
    expect(error).toBeDefined();
  });
});

describe("validators/auth.validator — connexion", () => {
  const validBody = { email: "  ADA@Example.COM ", password: "secret123" };

  it("accepte un corps valide et normalise l’email sans toucher au mot de passe", () => {
    // Act
    const { error, value } = authLoginSchema.validate(validBody);

    // Assert
    expect(error).toBeUndefined();
    expect(value).toEqual({ email: "ada@example.com", password: "secret123" });
  });

  it.each(["email", "password"])("refuse un corps sans %s", (field) => {
    // Arrange
    const body = { ...validBody };
    delete body[field];

    // Act
    const { error } = authLoginSchema.validate(body);

    // Assert
    expect(error).toBeDefined();
  });

  it.each([
    ["un email invalide", { email: "pas-un-email" }],
    ["un mot de passe vide", { password: "" }],
  ])("refuse %s", (_label, overrides) => {
    // Act
    const { error } = authLoginSchema.validate({ ...validBody, ...overrides });

    // Assert
    expect(error).toBeDefined();
  });
});
