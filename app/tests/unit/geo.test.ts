// Tests unitaires : le lieu d'un run (règle des secteurs : arrondissements seulement à Paris, Lyon, Marseille).
// L'appel à OpenStreetMap est remplacé par une fausse réponse : pas de réseau.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasDistricts, placeFromPoint, sectorOf } from '../../src/lib/geo';

describe('hasDistricts', () => {
  it('Paris, Lyon, Marseille, sans tenir compte des accents ni des majuscules', () => {
    expect(hasDistricts('Paris')).toBe(true);
    expect(hasDistricts('lyon')).toBe(true);
    expect(hasDistricts(' MARSEILLE ')).toBe(true);
  });
  it('les autres villes ne sont pas découpées', () => {
    expect(hasDistricts('Gentilly')).toBe(false);
    expect(hasDistricts('Montrouge')).toBe(false);
  });
});

describe('sectorOf : secteur enregistré pour un run saisi', () => {
  it('arrondissement dans une grande ville', () => expect(sectorOf('Paris', '14e arr.')).toBe('14e arr.'));
  it('la ville si pas d\'arrondissement donné', () => expect(sectorOf('Paris', '')).toBe('Paris'));
  it('la ville ailleurs, même si un quartier est tapé', () => expect(sectorOf('Vincennes', 'Centre')).toBe('Vincennes'));
  it('rien sans ville', () => expect(sectorOf('  ', '14e arr.')).toBeNull());
});

describe('placeFromPoint : point GPS -> ville et secteur', () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (address: object) => vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ address }) })));

  it('Paris : garde l\'arrondissement', async () => {
    answer({ city: 'Paris', city_district: 'Paris 14e Arrondissement' });
    expect(await placeFromPoint(48.83, 2.33)).toEqual({ city: 'Paris', district: '14e arr.' });
  });
  it('1er arrondissement', async () => {
    answer({ city: 'Lyon', city_district: 'Lyon 1er Arrondissement' });
    expect(await placeFromPoint(45.76, 4.83)).toEqual({ city: 'Lyon', district: '1er arr.' });
  });
  it('petite ville : le quartier est ignoré, le secteur est la ville', async () => {
    answer({ town: 'Gentilly', suburb: 'Centre-ville' });
    expect(await placeFromPoint(48.81, 2.34)).toEqual({ city: 'Gentilly', district: 'Gentilly' });
  });
  it('pas de ville trouvée ou erreur réseau : rien', async () => {
    answer({ country: 'France' });
    expect(await placeFromPoint(0, 0)).toBeNull();
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('hors ligne'); }));
    expect(await placeFromPoint(0, 0)).toBeNull();
  });
});
