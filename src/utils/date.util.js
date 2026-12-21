const MILLISECONDS_PER_MINUTE = 60 * 1000;

/**
 * Ajoute un nombre de minutes à une date et renvoie une nouvelle date.
 */
exports.addMinutes = (date, minutes) => {
    // Conversion de la durée en millisecondes pour construire la date d'expiration.
    const offsetInMilliseconds = minutes * MILLISECONDS_PER_MINUTE;

    // Nouvelle instance de Date : la date d'origine n'est pas mutée.
    return new Date(date.getTime() + offsetInMilliseconds);
};
