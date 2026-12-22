const config = require("../config");
const { durationToMilliseconds } = require("./date.util");

const COOKIE_PATH = "/api/v1/auth";

const getBaseCookieOptions = () => ({
  httpOnly: true,
  secure: config.nodeEnv === "production",
  sameSite: "lax",
  path: COOKIE_PATH,
});

/**
 * Construit les options du cookie refresh, avec une durée de vie alignée sur le JWT.
 */
exports.buildRefreshCookieOptions = () => ({
  ...getBaseCookieOptions(),
  maxAge: durationToMilliseconds(config.jwt.refreshExpiresIn),
});

/**
 * Pose le cookie httpOnly contenant le refresh token.
 */
exports.setRefreshCookie = (res, refreshToken) => {
  res.cookie(
    config.jwt.refreshCookieName,
    refreshToken,
    exports.buildRefreshCookieOptions(),
  );
};

/**
 * Efface le cookie refresh avec les mêmes attributs de portée.
 */
exports.clearRefreshCookie = (res) => {
  res.clearCookie(config.jwt.refreshCookieName, getBaseCookieOptions());
};
