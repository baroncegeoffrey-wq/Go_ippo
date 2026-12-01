const TZ = 'Europe/Paris';

/**
 * « 2026-12-01 » + « 18:30 » à Paris → ISO UTC, en tenant compte de l'heure d'hiver ou d'été.
 * Calcul du décalage sans 'shortOffset' (pas toujours dispo sur Android) : on compare la même date lue à Paris et en UTC.
 */
export function parisToIso(day: string, hm: string) {
  const guess = new Date(`${day}T${hm}:00Z`);
  const at = (tz: string) => Date.parse(guess.toLocaleString('en-US', { timeZone: tz }));
  const mins = Math.round((at(TZ) - at('UTC')) / 60000);
  return new Date(guess.getTime() - (Number.isFinite(mins) ? mins : 60) * 60000).toISOString();
}
