const MILLISECONDS_PER_MINUTE = 60 * 1000;

const DURATION_UNITS_IN_MILLISECONDS = {
  ms: 1,
  s: 1000,
  m: MILLISECONDS_PER_MINUTE,
  h: 60 * MILLISECONDS_PER_MINUTE,
  d: 24 * 60 * MILLISECONDS_PER_MINUTE,
  w: 7 * 24 * 60 * MILLISECONDS_PER_MINUTE,
};

/**
 * Ajoute un nombre de minutes à une date et renvoie une nouvelle date.
 */
exports.addMinutes = (date, minutes) => {
  const offsetInMilliseconds = minutes * MILLISECONDS_PER_MINUTE;

  return new Date(date.getTime() + offsetInMilliseconds);
};

/**
 * Ajoute une durée (`15m`, `12h`, `7d`… ou nombre de secondes) à une date.
 */
exports.addDuration = (date, duration) =>
  new Date(date.getTime() + exports.durationToMilliseconds(duration));

/**
 * Convertit une durée exprimée en millisecondes (nombre) ou en chaîne (`15m`, `7d`…)
 * en millisecondes ; un nombre suit la convention JWT et représente des secondes.
 */
exports.durationToMilliseconds = (duration) => {
  if (typeof duration === "number" && Number.isFinite(duration)) {
    return duration * 1000;
  }

  if (typeof duration === "string") {
    const match = duration.trim().match(/^(\d+)\s*(ms|s|m|h|d|w)$/i);

    if (match) {
      const amount = Number(match[1]);
      const unit = match[2].toLowerCase();

      return amount * DURATION_UNITS_IN_MILLISECONDS[unit];
    }
  }

  throw new Error(`Durée invalide : "${duration}".`);
};
