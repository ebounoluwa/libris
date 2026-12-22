const { prisma } = require("../../../lib/prisma");
const repositories = require("../../../src/repositories");
const views = require("../../../src/views");
const builders = require("../../../src/builders");
const utils = require("../../../src/utils");
const { uniqueEmail } = require("../../fixtures/users.fixture");
const { deleteUsers } = require("../../helpers/db.helper");

describe("repositories/userSession.repository (intégration)", () => {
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

  it("crée puis retrouve une session par le hash de son identifiant", async () => {
    // Arrange
    const user = await createUser();
    const sessionIdHash = utils.hashSha256(utils.generateUuid());
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000);
    const payload = builders.buildSessionData({
      sessionIdHash,
      userId: user.id,
      expiresAt,
    });

    // Act
    const created = await repositories.createUserSession(payload);
    const found = await repositories.findSessionBySessionId(sessionIdHash);

    // Assert
    expect(created).toMatchObject({
      sessionIdHash,
      userId: user.id,
      expiresAt,
      revokedAt: null,
    });
    expect(created.id).toBeDefined();
    expect(found).toMatchObject({
      id: created.id,
      sessionIdHash,
      userId: user.id,
    });
  });

  it("renvoie null pour un hash de session inconnu", async () => {
    // Act
    const found = await repositories.findSessionBySessionId(
      utils.hashSha256(utils.generateUuid()),
    );

    // Assert
    expect(found).toBeNull();
  });

  it("révoque une session en renseignant revokedAt", async () => {
    // Arrange
    const user = await createUser();
    const sessionIdHash = utils.hashSha256(utils.generateUuid());
    const payload = builders.buildSessionData({
      sessionIdHash,
      userId: user.id,
      expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
    });
    await repositories.createUserSession(payload);

    // Act
    const updated = await repositories.updateUserSession(
      sessionIdHash,
      builders.buildSessionRevokedData(),
    );

    // Assert
    expect(updated.revokedAt).toBeInstanceOf(Date);
  });
});
