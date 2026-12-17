import { describe, it, expect } from 'vitest';
import { ocrLanguages, cleanOcrText } from '../src/lib/ocr.js';

describe('ocrLanguages', () => {
  it('reads Chinese and Japanese posts with English as well', () => {
    expect(ocrLanguages('zh-TW')).toBe('chi_tra+eng');
    expect(ocrLanguages('zh')).toBe('chi_tra+eng');
    expect(ocrLanguages('ja')).toBe('jpn+eng');
  });
  it('reads other posts as English', () => {
    expect(ocrLanguages('en')).toBe('eng');
    expect(ocrLanguages('de')).toBe('eng');
    expect(ocrLanguages('')).toBe('eng');
  });
});

describe('cleanOcrText', () => {
  it('removes the spaces put between CJK characters', () => {
    expect(cleanOcrText('棲 架 上 的 鳳 頭 蒼 鷹')).toBe('棲架上的鳳頭蒼鷹');
    expect(cleanOcrText('こ ん に ち は 、 世 界')).toBe('こんにちは、世界');
  });
  it('keeps spaces between words and next to Latin text', () => {
    expect(cleanOcrText('Hello  world')).toBe('Hello world');
    expect(cleanOcrText('使 用 Mastodon 發 文')).toBe('使用 Mastodon 發文');
  });
  it('drops blank lines and padding', () => {
    expect(cleanOcrText('\n  第 一 行 \n\n\n second line \n')).toBe('第一行\nsecond line');
  });
});
