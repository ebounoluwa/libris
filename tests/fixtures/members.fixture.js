const { uniqueEmail } = require("./users.fixture");

const buildMemberPayload = (overrides = {}) => ({
  name: "Grace Hopper",
  email: uniqueEmail("member"),
  phone: "+33123456789",
  ...overrides,
});

module.exports = { buildMemberPayload };
