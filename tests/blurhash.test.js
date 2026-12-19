import { describe, it, expect } from 'vitest';
import { blurhashAverage } from '../src/lib/blurhash.js';

describe('blurhashAverage', () => {
  it('reads the average colour', () => {
    const encode = (n) => { let s = ''; for (let i = 0; i < 4; i += 1) { s = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~'[n % 83] + s; n = Math.floor(n / 83); } return s; };
    expect(blurhashAverage(`00${encode(0x79bd9a)}rest`)).toBe('#79bd9a');
    expect(blurhashAverage(`00${encode(0)}rest`)).toBe('#000000');
  });
  it('gives null for missing or malformed hashes', () => {
    expect(blurhashAverage(null)).toBe(null);
    expect(blurhashAverage('abc')).toBe(null);
    expect(blurhashAverage('00 !!!rest')).toBe(null);
  });
});
