import { NoticeError, registerReader } from '../../apps/mobile/src/readNotice.web';

function pick(mode) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf';
    if (mode !== 'file') input.accept = 'image/png,image/jpeg';
    if (mode === 'camera') input.capture = 'environment';
    input.hidden = true;
    document.body.append(input);
    const finish = () => {
      input.remove();
      resolve(input.files?.[0] || null);
    };
    input.onchange = finish;
    input.oncancel = finish;
    input.click();
  });
}
const asset = (name) => new URL(name, document.baseURI).href;
const load = (name) => import(asset(name));
const fail = (message) => {
  throw new NoticeError(message);
};
function canvasFor(width, height) {
  if (!width || !height || !Number.isFinite(width + height)) fail('Görsel boyutları geçersiz.');
  const canvas = document.createElement('canvas');
  const scale = Math.min(2400 / Math.max(width, height), Math.sqrt(4000000 / (width * height)));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d', { alpha: false });
  context.fillStyle = 'white';
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context, scale };
}
async function imageCanvas(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { canvas, context } = canvasFor(image.naturalWidth, image.naturalHeight);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}
async function pdfText(page, ocr) {
  const { items } = await page.getTextContent();
  let text = '',
    previous;
  for (const item of items) {
    if (!('str' in item)) continue;
    if (
      previous &&
      (previous.hasEOL ||
        Math.abs(previous.transform[5] - item.transform[5]) > Math.max(2, item.height * 0.5))
    )
      text += '\n';
    text += item.str;
    previous = item;
  }
  if (text.trim()) return text;
  const viewport = page.getViewport({ scale: 1 });
  const { canvas, context, scale } = canvasFor(viewport.width, viewport.height);
  try {
    await page.render({ canvasContext: context, viewport: page.getViewport({ scale }) }).promise;
    return await ocr(canvas);
  } finally {
    canvas.width = canvas.height = 0;
  }
}
async function extract(file, progress) {
  if (!file.size || file.size > 10485760) fail('Boş olmayan, en fazla 10 MB boyutunda bir dosya seç.');
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const starts = (...magic) => magic.every((n, i) => bytes[i] === n);
  const pdf = starts(37, 80, 68, 70, 45);
  if (!pdf && !starts(137, 80, 78, 71, 13, 10, 26, 10) && !starts(255, 216, 255))
    fail('Yalnız PDF, PNG veya JPEG seç. HEIC fotoğrafını önce JPEG olarak kaydet.');
  let worker,
    task,
    pageLabel = '';
  async function ocr(canvas) {
    if (!worker) {
      progress('Türkçe metin okuyucu yükleniyor…');
      const { default: Tesseract } = await load('ocr.js');
      worker = await Tesseract.createWorker('tur', 1, {
        workerPath: asset('worker.min.js'),
        corePath: asset('tesseract-core-lstm.wasm.js'),
        langPath: asset('.').replace(/\/$/, ''),
        workerBlobURL: false,
        logger: (event) => {
          if (event.status === 'recognizing text')
            progress(pageLabel + 'Metin okunuyor · %' + Math.round(100 * event.progress));
        },
      });
    }
    return (await worker.recognize(canvas)).data.text;
  }
  try {
    let text = '';
    if (pdf) {
      progress('PDF açılıyor…');
      const lib = await load('pdf.js');
      lib.GlobalWorkerOptions.workerSrc = asset('pdf.worker.js');
      task = lib.getDocument({
        data: new Uint8Array(await file.arrayBuffer()),
        isEvalSupported: false,
        disableFontFace: true,
        standardFontDataUrl: asset('standard_fonts/'),
      });
      const doc = await task.promise;
      if (doc.numPages > 6) fail('PDF en fazla 6 sayfa olabilir.');
      for (let i = 1; i <= doc.numPages; i++) {
        pageLabel = i + '/' + doc.numPages + ' · ';
        progress(pageLabel + 'Sayfa okunuyor…');
        const page = await doc.getPage(i);
        try {
          const part = (await pdfText(page, ocr)).trim();
          if (!part) fail(i + '. sayfada metin bulunamadı. İlgili sayfaları ayrı seç.');
          text += (i === 1 ? '' : '\n') + part;
        } finally {
          page.cleanup();
        }
      }
    } else {
      const canvas = await imageCanvas(file);
      try {
        text = await ocr(canvas);
      } finally {
        canvas.width = canvas.height = 0;
      }
    }
    if (!text.trim()) fail('Metin bulunamadı. Daha net bir görsel seç.');
    if (text.length > 20000) fail('Metin çok uzun. Yalnızca ilgili sayfayı seç.');
    return text.trim();
  } finally {
    await worker?.terminate();
    await task?.destroy();
  }
}
registerReader(async (progress, mode) => {
  const file = await pick(mode);
  if (!file) return null;
  progress('Dosya açılıyor…');
  const text = await extract(file, progress),
    uri = URL.createObjectURL(file);
  return {
    text,
    uri,
    pdf: file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'),
    release: () => URL.revokeObjectURL(uri),
    open: async () => {
      window.open(uri, '_blank', 'noopener,noreferrer');
    },
  };
});
