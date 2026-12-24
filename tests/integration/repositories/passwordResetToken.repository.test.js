const { prisma } = require("../../../lib/prisma");
const repositories = require("../../../src/repositories");
const views = require("../../../src/views");
const utils = require("../../../src/utils");
const { OTP_PURPOSE } = require("../../../src/constants");
const { uniqueEmail } = require("../../fixtures/users.fixture");
const { deleteUsers } = require("../../helpers/db.helper");

const uniqueTokenHash = () => utils.hashInSha(utils.generateResetToken());

describe("repositories/passwordResetToken.repository (intégration)", () => {
  const createdIds = [];

  const createUser = async () => {
    const created = await repositories.createUser(
      { name: "Test User", email: uniqueEmail(), passwordHash: "hash" },
      views.USER_PUBLIC_VIEW,
    );
    createdIds.push(created.id);
    return created;
  };

  afterEach(async () => {
    await deleteUsers(createdIds);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("crée puis retrouve un jeton de réinitialisation par son hash", async () => {
    // Arrange
    const user = await createUser();
    const tokenHash = uniqueTokenHash();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    // Act
    const created = await repositories.createPasswordResetToken({
      userId: user.id,
      tokenHash,
      expiresAt,
    });
    const found = await repositories.findPasswordResetTokenByHash(tokenHash);

    // Assert
    expect(created).toMatchObject({
      userId: user.id,
      tokenHash,
      expiresAt,
      usedAt: null,
    });
    expect(created.id).toBeDefined();
    expect(found).toMatchObject({ id: created.id, userId: user.id });
  });

  it("invalide uniquement les jetons actifs de l’utilisateur ciblé", async () => {
    // Arrange
    const user = await createUser();
    const otherUser = await createUser();
    const previousUsedAt = new Date("2026-12-20T12:00:00.000Z");
    const usedAt = new Date("2026-12-24T12:00:00.000Z");
    const activeHash = uniqueTokenHash();
    const alreadyUsedHash = uniqueTokenHash();
    const otherUserHash = uniqueTokenHash();
    const expiresAt = new Date("2026-12-24T12:10:00.000Z");
    await repositories.createPasswordResetToken({
      userId: user.id,
      tokenHash: activeHash,
      expiresAt,
    });
    await repositories.createPasswordResetToken({
      userId: user.id,
      tokenHash: alreadyUsedHash,
      expiresAt,
      usedAt: previousUsedAt,
    });
    await repositories.createPasswordResetToken({
      userId: otherUser.id,
      tokenHash: otherUserHash,
      expiresAt,
    });

    // Act
    await repositories.invalidatePasswordResetTokens(user.id, usedAt);

    // Assert
    const active = await repositories.findPasswordResetTokenByHash(activeHash);
    const alreadyUsed =
      await repositories.findPasswordResetTokenByHash(alreadyUsedHash);
    const otherUserToken =
      await repositories.findPasswordResetTokenByHash(otherUserHash);
    expect(active.usedAt).toEqual(usedAt);
    expect(alreadyUsed.usedAt).toEqual(previousUsedAt);
    expect(otherUserToken.usedAt).toBeNull();
  });

  it("consomme l’OTP, invalide les anciens jetons puis crée le nouveau dans une transaction", async () => {
    // Arrange
    const user = await createUser();
    const consumedAt = new Date("2026-12-24T12:00:00.000Z");
    const oldTokenHash = uniqueTokenHash();
    const newTokenHash = uniqueTokenHash();
    const expiresAt = new Date("2026-12-24T12:10:00.000Z");
    const otp = await repositories.createOtpCode({
      userId: user.id,
      codeHash: "otp-hash",
      purpose: OTP_PURPOSE.PASSWORD_RESET,
      expiresAt,
    });
    await repositories.createPasswordResetToken({
      userId: user.id,
      tokenHash: oldTokenHash,
      expiresAt,
    });

    // Act
    const created = await repositories.consumeOtpAndCreatePasswordResetToken({
      otpCodeId: otp.id,
      consumedAt,
      token: { userId: user.id, tokenHash: newTokenHash, expiresAt },
    });

    // Assert
    expect(created).toMatchObject({
      userId: user.id,
      tokenHash: newTokenHash,
      usedAt: null,
      expiresAt,
    });

    const storedOtp = await prisma.otpCode.findUnique({
      where: { id: otp.id },
    });
    const oldToken =
      await repositories.findPasswordResetTokenByHash(oldTokenHash);
    const newToken =
      await repositories.findPasswordResetTokenByHash(newTokenHash);
    expect(storedOtp.consumedAt).toEqual(consumedAt);
    expect(oldToken.usedAt).toEqual(consumedAt);
    expect(newToken).toMatchObject({ id: created.id, usedAt: null });
  });
});
