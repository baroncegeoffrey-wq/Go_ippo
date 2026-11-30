// Lecture d'un fichier GPX (export Garmin Connect / Strava) : distance, durée, dates.

export type ParsedRun = {
  started_at: string;
  ended_at: string;
  duration_s: number;
  distance_m: number;
  name: string | null;
  points: number;
  start_lat: number;
  start_lng: number;
};

function haversine(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function parseGpx(xml: string): ParsedRun {
  // Regex plutôt que DOMParser : marche aussi sur mobile
  const pts: { lat: number; lon: number; t: number | null }[] = [];
  const re = /<trkpt[^>]*?lat="([-\d.]+)"[^>]*?lon="([-\d.]+)"[^>]*?(?:\/>|>([\s\S]*?)<\/trkpt>)/g;
  const reLonFirst = /<trkpt[^>]*?lon="([-\d.]+)"[^>]*?lat="([-\d.]+)"[^>]*?(?:\/>|>([\s\S]*?)<\/trkpt>)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const time = m[3]?.match(/<time>([^<]+)<\/time>/)?.[1];
    pts.push({ lat: +m[1], lon: +m[2], t: time ? Date.parse(time) : null });
  }
  if (pts.length === 0) {
    while ((m = reLonFirst.exec(xml))) {
      const time = m[3]?.match(/<time>([^<]+)<\/time>/)?.[1];
      pts.push({ lat: +m[2], lon: +m[1], t: time ? Date.parse(time) : null });
    }
  }
  if (pts.length < 2) throw new Error('Fichier GPX vide ou illisible');

  let dist = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = haversine(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
    if (d < 500) dist += d; // ignore les sauts GPS aberrants
  }

  const times = pts.map((p) => p.t).filter((t): t is number => t !== null && !Number.isNaN(t));
  if (times.length < 2) throw new Error("Pas d'horodatage dans ce GPX");
  const start = Math.min(...times);
  const end = Math.max(...times);

  const name = xml.match(/<trk>[\s\S]*?<name>([^<]*)<\/name>/)?.[1] ?? null;
  const type = xml.match(/<trk>[\s\S]*?<type>([^<]*)<\/type>/)?.[1]?.toLowerCase();
  if (type && !/run|course|9|running/.test(type)) {
    throw new Error(`Cette activité n'est pas une course à pied (type : ${type})`);
  }

  return {
    started_at: new Date(start).toISOString(),
    ended_at: new Date(end).toISOString(),
    duration_s: Math.round((end - start) / 1000),
    distance_m: Math.round(dist),
    start_lat: pts[0].lat,
    start_lng: pts[0].lon,
    name,
    points: pts.length,
  };
}
