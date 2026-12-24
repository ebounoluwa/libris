const { prisma } = require("../../../lib/prisma");
const repositories = require("../../../src/repositories");
const views = require("../../../src/views");
const { uniqueEmail } = require("../../fixtures/users.fixture");
const { deleteUsers } = require("../../helpers/db.helper");

describe("repositories/user.repository (intégration)", () => {
  const createdIds = [];

  afterEach(async () => {
    await deleteUsers(createdIds);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("crée puis retrouve un utilisateur par email", async () => {
    // Arrange
    const email = uniqueEmail();

    // Act
    const created = await repositories.createUser(
      { name: "Test User", email, passwordHash: "hash" },
      views.USER_PUBLIC_VIEW,
    );
    createdIds.push(created.id);

    const found = await repositories.findUserByEmail(
      email,
      views.USER_PUBLIC_VIEW,
    );

    // Assert
    expect(created).toMatchObject({ name: "Test User", email });
    expect(created.id).toBeDefined();
    expect(created).not.toHaveProperty("passwordHash");
    expect(found).toMatchObject({ id: created.id, email });
    expect(found).not.toHaveProperty("passwordHash");
  });

  it("renvoie null pour un email inconnu", async () => {
    // Act
    const found = await repositories.findUserByEmail(
      uniqueEmail(),
      views.USER_PUBLIC_VIEW,
    );

    // Assert
    expect(found).toBeNull();
  });

  it("retrouve un utilisateur par son identifiant avec la projection demandée", async () => {
    // Arrange
    const email = uniqueEmail();
    const created = await repositories.createUser(
      { name: "Test User", email, passwordHash: "hash" },
      views.USER_PUBLIC_VIEW,
    );
    createdIds.push(created.id);

    // Act
    const publicUser = await repositories.findUserById(
      created.id,
      views.USER_PUBLIC_VIEW,
    );
    const authUser = await repositories.findUserById(
      created.id,
      views.USER_AUTH_VIEW,
    );

    // Assert
    expect(publicUser).toMatchObject({ id: created.id, email });
    expect(publicUser).not.toHaveProperty("passwordHash");
    expect(authUser).toMatchObject({
      id: created.id,
      email,
      passwordHash: "hash",
      tokenVersion: 0,
    });
  });

  it("met à jour le mot de passe, incrémente la version des jetons et révoque les sessions actives", async () => {
    // Arrange
    const email = uniqueEmail();
    const created = await repositories.createUser(
      { name: "Test User", email, passwordHash: "old-hash" },
      views.USER_PUBLIC_VIEW,
    );
    createdIds.push(created.id);

    const activeHash = `active-${created.id}`;
    const revokedHash = `revoked-${created.id}`;
    const previousRevokedAt = new Date("2026-12-20T12:00:00.000Z");
    const revokedAt = new Date("2026-12-24T12:00:00.000Z");
    await repositories.createUserSession({
      sessionIdHash: activeHash,
      userId: created.id,
      expiresAt: new Date("2026-12-25T12:00:00.000Z"),
    });
    await repositories.createUserSession({
      sessionIdHash: revokedHash,
      userId: created.id,
      expiresAt: new Date("2026-12-25T12:00:00.000Z"),
      revokedAt: previousRevokedAt,
    });

    // Act
    const updated = await repositories.updateUserPasswordAndRevokeSessions(
      {
        userId: created.id,
        passwordHash: "new-hash",
        revokedAt,
      },
      views.USER_PUBLIC_VIEW,
    );

    // Assert
    expect(updated).toMatchObject({ id: created.id, email });
    expect(updated).not.toHaveProperty("passwordHash");
    expect(updated).not.toHaveProperty("tokenVersion");

    const user = await repositories.findUserById(
      created.id,
      views.USER_AUTH_VIEW,
    );
    expect(user.passwordHash).toBe("new-hash");
    expect(user.tokenVersion).toBe(1);

    const activeSession = await repositories.findSessionBySessionId(activeHash);
    const revokedSession =
      await repositories.findSessionBySessionId(revokedHash);
    expect(activeSession.revokedAt).toEqual(revokedAt);
    expect(revokedSession.revokedAt).toEqual(previousRevokedAt);
  });

  it("incrémente la version des jetons et renvoie la nouvelle valeur", async () => {
    // Arrange
    const email = uniqueEmail();
    const created = await repositories.createUser(
      { name: "Test User", email, passwordHash: "hash" },
      views.USER_PUBLIC_VIEW,
    );
    createdIds.push(created.id);

    // Act
    const tokenVersion = await repositories.incrementTokenVersion(created.id);
    const user = await repositories.findUserById(
      created.id,
      views.USER_AUTH_VIEW,
    );

    // Assert
    expect(tokenVersion).toBe(1);
    expect(user.tokenVersion).toBe(1);
  });

  it("réinitialise le mot de passe avec un jeton, révoque les sessions et consomme les jetons", async () => {
    // Arrange
    const email = uniqueEmail();
    const created = await repositories.createUser(
      { name: "Test User", email, passwordHash: "old-hash" },
      views.USER_PUBLIC_VIEW,
    );
    createdIds.push(created.id);

    const activeSessionHash = `active-${created.id}`;
    const revokedAt = new Date("2026-12-24T12:00:00.000Z");
    const expiresAt = new Date("2026-12-24T12:10:00.000Z");
    const targetHash = `target-${created.id}`;
    const otherHash = `other-${created.id}`;
    await repositories.createUserSession({
      sessionIdHash: activeSessionHash,
      userId: created.id,
      expiresAt: new Date("2026-12-25T12:00:00.000Z"),
    });
    const target = await repositories.createPasswordResetToken({
      userId: created.id,
      tokenHash: targetHash,
      expiresAt,
    });
    await repositories.createPasswordResetToken({
      userId: created.id,
      tokenHash: otherHash,
      expiresAt,
    });
    const payload = {
      tokenId: target.id,
      userId: created.id,
      passwordHash: "new-hash",
      revokedAt,
    };

    // Act
    const updated = await repositories.resetUserPasswordWithToken(
      payload,
      views.USER_PUBLIC_VIEW,
    );
    const replayed = await repositories.resetUserPasswordWithToken(
      { ...payload, passwordHash: "other-hash" },
      views.USER_PUBLIC_VIEW,
    );

    // Assert
    expect(updated).toMatchObject({ id: created.id, email });
    expect(updated).not.toHaveProperty("passwordHash");
    expect(replayed).toBeNull();

    const user = await repositories.findUserById(
      created.id,
      views.USER_AUTH_VIEW,
    );
    expect(user).toMatchObject({ passwordHash: "new-hash", tokenVersion: 1 });

    const session =
      await repositories.findSessionBySessionId(activeSessionHash);
    const consumedTarget =
      await repositories.findPasswordResetTokenByHash(targetHash);
    const consumedOther =
      await repositories.findPasswordResetTokenByHash(otherHash);
    expect(session.revokedAt).toEqual(revokedAt);
    expect(consumedTarget.usedAt).toEqual(revokedAt);
    expect(consumedOther.usedAt).toEqual(revokedAt);
  });

  it("refuse un jeton expiré ou inconnu sans modifier le compte", async () => {
    // Arrange
    const email = uniqueEmail();
    const created = await repositories.createUser(
      { name: "Test User", email, passwordHash: "old-hash" },
      views.USER_PUBLIC_VIEW,
    );
    createdIds.push(created.id);

    const sessionHash = `active-${created.id}`;
    const revokedAt = new Date("2026-12-24T12:00:00.000Z");
    const tokenHash = `expired-${created.id}`;
    await repositories.createUserSession({
      sessionIdHash: sessionHash,
      userId: created.id,
      expiresAt: new Date("2026-12-25T12:00:00.000Z"),
    });
    const token = await repositories.createPasswordResetToken({
      userId: created.id,
      tokenHash,
      expiresAt: new Date("2026-12-24T11:59:59.000Z"),
    });

    // Act
    const result = await repositories.resetUserPasswordWithToken(
      {
        tokenId: token.id,
        userId: created.id,
        passwordHash: "new-hash",
        revokedAt,
      },
      views.USER_PUBLIC_VIEW,
    );

    // Assert
    expect(result).toBeNull();
    const user = await repositories.findUserById(
      created.id,
      views.USER_AUTH_VIEW,
    );
    const session = await repositories.findSessionBySessionId(sessionHash);
    const storedToken =
      await repositories.findPasswordResetTokenByHash(tokenHash);
    expect(user).toMatchObject({ passwordHash: "old-hash", tokenVersion: 0 });
    expect(session.revokedAt).toBeNull();
    expect(storedToken.usedAt).toBeNull();
  });
});
