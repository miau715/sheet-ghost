// Reading text in a picture (for its description), in the browser with tesseract.js.
// Everything it needs is served by this site under ocr/: the worker script and the
// recognition engine (copied from node_modules at build), and the "fast" language data
// (tessdata_fast, Apache-2.0) for Traditional Chinese, Japanese and English. None of it is
// loaded until someone asks; the language data is then kept in the browser's IndexedDB.

/** The tesseract languages for a post language: its own, if there is one here, and English. */
export function ocrLanguages(lang) {
  const code = (lang || '').toLowerCase();
  if (code.startsWith('zh')) return 'chi_tra+eng';
  if (code.startsWith('ja')) return 'jpn+eng';
  return 'eng';
}

const CJK = '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\u3000-\\u303f\\uff00-\\uffef';
const CJK_GAP = new RegExp(`(?<=[${CJK}]) +(?=[${CJK}])`, 'gu');

/** Tidies recognised text: no spaces between CJK characters, no blank or padded lines. */
export function cleanOcrText(text) {
  return text
    .split('\n')
    .map((line) => line.replace(CJK_GAP, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

let current = null; // { langs, worker: Promise }

function workerFor(langs) {
  if (current?.langs === langs) return current.worker;
  current?.worker.then((w) => w.terminate()).catch(() => {});
  const base = new URL('ocr/', document.baseURI).href;
  const worker = import('tesseract.js').then(({ createWorker, OEM }) => createWorker(langs, OEM.LSTM_ONLY, {
    workerPath: `${base}worker.min.js`,
    corePath: base,
    langPath: base,
    // A worker started from a blob: address would not be allowed by the site's security policy.
    workerBlobURL: false,
  }));
  current = { langs, worker };
  worker.catch(() => { if (current?.worker === worker) current = null; });
  return worker;
}

/** The text in the picture at `url` (fetched here, so a server's address works too). */
export async function recognizeText(url, lang) {
  const image = await fetch(url).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.blob();
  });
  const worker = await workerFor(ocrLanguages(lang));
  const { data } = await worker.recognize(image);
  return cleanOcrText(data.text || '');
}
