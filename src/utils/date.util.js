const MILLISECONDS_PER_MINUTE = 60 * 1000;

/**
 * Ajoute un nombre de minutes à une date et renvoie une nouvelle date.
 */
exports.addMinutes = (date, minutes) => {
    const offsetInMilliseconds = minutes * MILLISECONDS_PER_MINUTE;

    return new Date(date.getTime() + offsetInMilliseconds);
};
