const ms = require("ms");

const MS_PER_DAY = 24 * 60 * 60 * 1000;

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

/**
 * Ajoute un nombre de jours à une date et renvoie une nouvelle date.
 */
exports.addDays = (date, days) => {
  return new Date(date.getTime() + days * MS_PER_DAY);
};

/**
 * Calcule l'écart entre deux dates en jours, arrondi au jour supérieur.
 */
exports.diffInDaysCeil = (laterDate, earlierDate) => {
  return Math.ceil((laterDate.getTime() - earlierDate.getTime()) / MS_PER_DAY);
};
