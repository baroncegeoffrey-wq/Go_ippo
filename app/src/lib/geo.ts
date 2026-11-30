// Lieu d'un run à partir du point de départ GPS (OpenStreetMap / Nominatim, sans clé).

export type Place = { city: string; district: string };

/** Seules ces villes sont découpées en arrondissements. Ailleurs, le secteur c'est la ville entière. */
export const CITIES_WITH_DISTRICTS = ['Paris', 'Lyon', 'Marseille'];
const norm = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function hasDistricts(city: string): boolean {
  return CITIES_WITH_DISTRICTS.some((c) => norm(c) === norm(city));
}
/** Secteur à enregistrer pour un run : l'arrondissement dans les grandes villes, sinon la ville */
export function sectorOf(city: string, district: string): string | null {
  const c = city.trim();
  if (!c) return null;
  return hasDistricts(c) ? (district.trim() || c) : c;
}

/** "Paris 14e Arrondissement" -> "14e arr." */
function cleanDistrict(raw: string | undefined, city: string): string {
  if (!raw || !hasDistricts(city)) return city;
  const arr = raw.match(/(\d{1,2})(?:e|er|ème)?\s*arrondissement/i);
  if (arr) return `${arr[1]}${arr[1] === '1' ? 'er' : 'e'} arr.`;
  return city; // pas d'arrondissement trouvé : on garde la ville
}

export async function placeFromPoint(lat: number, lng: number): Promise<Place | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=fr&lat=${lat}&lon=${lng}`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const a = (await res.json())?.address ?? {};
    const city: string | undefined = a.city ?? a.town ?? a.village ?? a.municipality;
    if (!city) return null;
    return { city, district: cleanDistrict(a.city_district ?? a.suburb ?? a.quarter ?? a.neighbourhood, city) };
  } catch {
    return null;
  }
}
