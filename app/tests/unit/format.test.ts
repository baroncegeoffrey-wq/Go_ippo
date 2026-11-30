// Tests unitaires : les fonctions d'affichage (km, durées, allures, noms de course), sans réseau ni base.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { courseName, duration, km, pace, shortSecte, timeLeft } from '../../src/lib/format';

describe('km : mètres stockés en base -> texte affiché', () => {
  it('convertit en km avec une virgule', () => expect(km(12345)).toBe('12,3'));
  it('affiche 0,0 sans valeur', () => { expect(km(null)).toBe('0,0'); expect(km(undefined)).toBe('0,0'); });
  it('accepte un autre nombre de décimales', () => expect(km(5000, 0)).toBe('5'));
});

describe('duration : secondes -> h:mm:ss', () => {
  it('moins d\'une heure', () => expect(duration(27 * 60 + 5)).toBe('27:05'));
  it('plus d\'une heure', () => expect(duration(3600 + 2 * 60 + 9)).toBe('1:02:09'));
});

describe('pace : allure au km', () => {
  it('10 km en 50 min = 5:00 /km', () => expect(pace(10000, 3000)).toBe('5:00 /km'));
  it('pas de distance = tiret', () => expect(pace(0, 3000)).toBe('-'));
});

describe('shortSecte / courseName : titres courts des missions divines', () => {
  it('retire l\'article et le complément', () => {
    expect(shortSecte('Les Moines du Fractionné')).toBe('Moines');
    expect(shortSecte('La Meute de Montsouris')).toBe('Meute');
    expect(shortSecte('Ordre du Dernier Kilomètre')).toBe('Ordre');
  });
  it('garde un nom sans article', () => expect(shortSecte('Clan Clan Qlan')).toBe('Clan Clan Qlan'));
  it('raccourcit une mission divine', () => {
    expect(courseName({ name: 'Mission divine : Clan Clan Qlan vs Les Moines du Fractionné' })).toBe('Clan Clan Qlan vs Moines');
  });
  it('ne touche pas aux autres courses', () => expect(courseName({ name: 'Les Lève-tôt' })).toBe('Les Lève-tôt'));
});

describe('timeLeft : compte à rebours', () => {
  afterEach(() => vi.useRealTimers());
  it('jours et heures', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    expect(timeLeft('2026-12-03T13:30:00Z')).toBe('2 j 3 h');
  });
  it('heures et minutes', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    expect(timeLeft('2026-12-01T12:15:00Z')).toBe('2 h 15 min');
  });
  it('course finie', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    expect(timeLeft('2026-11-30T10:00:00Z')).toBe('terminé');
  });
});
