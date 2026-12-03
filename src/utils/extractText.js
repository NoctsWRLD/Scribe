/**
 * Read the text out of a PDF or Word (.docx) file, in the browser. The file
 * itself is never uploaded anywhere.
 */
export const ACCEPTED_FILES = '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*';
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

export function fileKind(file) {
  const name = file?.name?.toLowerCase() || '';
  if (name.endsWith('.pdf') || file?.type === 'application/pdf') return 'pdf';
  if (name.endsWith('.docx')) return 'docx';
  return null;
}

async function pdfText(buffer) {
  const pdfjs = await import('pdfjs-dist');
  const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const pdf = await pdfjs.getDocument({ data: buffer }).promise;
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const page = await pdf.getPage(number);
    const content = await page.getTextContent();
    pages.push(content.items.map((item) => item.str + (item.hasEOL ? '\n' : ' ')).join(''));
  }
  return pages.join('\n\n');
}

async function docxText(buffer) {
  const { default: mammoth } = await import('mammoth');
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  return result.value;
}

/** An error the student can act on; its message is a translatable Slovenian sentence. */
const fail = (message) => Object.assign(new Error(message), { known: true });


export async function extractText(file) {
  const kind = fileKind(file);
  if (!kind) throw fail('Izberi datoteko PDF ali Word (.docx).');
  if (file.size > MAX_FILE_BYTES) throw fail('Datoteka je prevelika. Največ 20 MB.');
  const buffer = await file.arrayBuffer();
  const text = (kind === 'pdf' ? await pdfText(buffer) : await docxText(buffer))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!text) throw fail('V datoteki ni besedila. Skenirani PDF-ji brez besedila niso podprti.');
  return text;
}

/**
 * A photo (of the board, a textbook page, a maths problem) as a JPEG data URL
 * the AI can read: at most 1600 px on the long side, a few hundred KB.
 */
export async function readImage(file) {
  if (!file?.type?.startsWith('image/')) throw fail('Izberi sliko (JPG, PNG ali WebP).');
  if (file.size > MAX_FILE_BYTES) throw fail('Datoteka je prevelika. Največ 20 MB.');
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw fail('Te slike ni mogoče odpreti. Poskusi s fotografijo JPG ali PNG.');
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', 0.85);
}
