import { describe, expect, it } from 'vitest';
import { maskText, splitMentions } from '../../src/lib/chatFilter';

describe('chat bienveillant', () => {
  it('masque un gros mot seul', () => expect(maskText('oh merde mes baskets')).toBe('oh m**** mes baskets'));
  it('ne touche pas un mot qui le contient', () => expect(maskText('content de courir')).toBe('content de courir'));
  it('masque sans tenir compte des majuscules', () => expect(maskText('Putain de côte')).toBe('P***** de côte'));
  it('repère une mention connue', () => {
    expect(splitMentions('salut @Mehdi on court ?', ['Mehdi', 'Karim'])).toEqual([
      { text: 'salut ', mention: false }, { text: '@Mehdi', mention: true }, { text: ' on court ?', mention: false },
    ]);
  });
  it('ignore un @ sans pseudo connu', () => expect(splitMentions('mail@truc', ['Mehdi'])).toEqual([{ text: 'mail@truc', mention: false }]));
});
