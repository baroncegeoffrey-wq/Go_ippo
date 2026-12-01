import { describe, expect, it } from 'vitest';
import { parisToIso } from '../../src/lib/parisTime';

describe('heure de Paris → UTC (Envie de courir)', () => {
  it("l'hiver : 18:30 à Paris = 17:30 UTC", () => expect(parisToIso('2026-12-01', '18:30')).toBe('2026-12-01T17:30:00.000Z'));
  it("l'été : 18:30 à Paris = 16:30 UTC", () => expect(parisToIso('2026-07-01', '18:30')).toBe('2026-07-01T16:30:00.000Z'));
  it('minuit passe bien au jour d’avant en UTC', () => expect(parisToIso('2026-12-02', '00:15')).toBe('2026-12-01T23:15:00.000Z'));
});
