jest.mock("../../../../src/integrations", () => ({
  emailVerificationCode: jest.fn(() => "<html>code</html>"),
  passwordResetCode: jest.fn(() => "<html>reset-code</html>"),
  sendEmail: jest.fn(),
}));

const integrations = require("../../../../src/integrations");
const notifications = require("../../../../src/services/notifications");

describe("services/notifications/auth.notifier", () => {
  it("choisit le destinataire, le sujet et le template du code de vérification", async () => {
    // Arrange
    integrations.sendEmail.mockResolvedValue(true);
    const payload = {
      user: { name: "Alice", email: "alice@example.com" },
      code: "123456",
      expiresInMinutes: 10,
    };

    // Act
    const result = await notifications.notifyEmailVerificationCode(payload);

    // Assert
    expect(integrations.emailVerificationCode).toHaveBeenCalledWith({
      name: "Alice",
      code: "123456",
      expiresInMinutes: 10,
    });
    expect(integrations.sendEmail).toHaveBeenCalledWith(
      "alice@example.com",
      "Votre code de vérification",
      "<html>code</html>",
    );
    expect(result).toBe(true);
  });

  it("ne fait rien et renvoie false sans compte en attente", async () => {
    // Act
    const result = await notifications.notifyEmailVerificationCode(null);

    // Assert
    expect(result).toBe(false);
    expect(integrations.emailVerificationCode).not.toHaveBeenCalled();
    expect(integrations.sendEmail).not.toHaveBeenCalled();
  });

  it("choisit le destinataire, le sujet et le template du code de réinitialisation", async () => {
    // Arrange
    integrations.sendEmail.mockResolvedValue(true);
    const payload = {
      user: { name: "Alice", email: "alice@example.com" },
      code: "654321",
      expiresInMinutes: 15,
    };

    // Act
    const result = await notifications.notifyPasswordResetCode(payload);

    // Assert
    expect(integrations.passwordResetCode).toHaveBeenCalledWith({
      name: "Alice",
      code: "654321",
      expiresInMinutes: 15,
    });
    expect(integrations.sendEmail).toHaveBeenCalledWith(
      "alice@example.com",
      "Réinitialisation de votre mot de passe",
      "<html>reset-code</html>",
    );
    expect(result).toBe(true);
  });

  it("ne fait rien et renvoie false pour une demande de réinitialisation sans compte", async () => {
    // Act
    const result = await notifications.notifyPasswordResetCode(null);

    // Assert
    expect(result).toBe(false);
    expect(integrations.passwordResetCode).not.toHaveBeenCalled();
    expect(integrations.sendEmail).not.toHaveBeenCalled();
  });
});
