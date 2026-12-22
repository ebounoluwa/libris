const ms = require("ms");

/**
 * Formate une date en français (jour mois année).
 */
exports.formatDateFR = (date) => {
  return new Date(date).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

/**
 * Calcule une date d'expiration à partir d'une durée en millisecondes.
 */
exports.getExpirationDate = (duration) => {
  return new Date(Date.now() + exports.getDurationInMs(duration));
};

/**
 * Retourne la durée en millisecondes.
 * Si la durée est un nombre, il est traité comme des secondes (convention JWT).
 */
exports.getDurationInMs = (duration) => {
  if (typeof duration === "number" && Number.isFinite(duration)) {
    return duration * 1000;
  }
  return ms(duration);
};

/**
 * Retourne la date avant une durée en millisecondes.
 */
exports.getDateBeforeDuration = (duration) => {
  return new Date(Date.now() - exports.getDurationInMs(duration));
};

/**
 * Ajoute un nombre de minutes à une date et renvoie une nouvelle date.
 */
exports.addMinutes = (date, minutes) => {
  return new Date(date.getTime() + minutes * 60 * 1000);
};

/**
 * Ajoute une durée (`15m`, `12h`, `7d`… ou nombre de secondes) à une date.
 */
exports.addDuration = (date, duration) => {
  return new Date(date.getTime() + exports.getDurationInMs(duration));
};
