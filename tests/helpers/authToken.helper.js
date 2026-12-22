const jwt = require("jsonwebtoken");

const config = require("../../src/config");

const generateAccessToken = (
  user = { id: "user-1", tokenVersion: 0 },
  sessionId = "session-1",
) =>
  jwt.sign(
    {
      userId: user.id,
      sessionId,
      tokenVersion: user.tokenVersion,
      type: "access",
    },
    config.jwt.accessSecret,
    {
      expiresIn: config.jwt.accessExpiresIn,
    },
  );

const authHeader = (user) => ({
  Authorization: `Bearer ${generateAccessToken(user)}`,
});

module.exports = { generateAccessToken, authHeader };
