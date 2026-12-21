/**
 * Ajoute un nombre de minutes à une date et renvoie une nouvelle date.
 */
exports.addMinutes = (date, minutes) => new Date(date.getTime() + minutes * 60 * 1000);
