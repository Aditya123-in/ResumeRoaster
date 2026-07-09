import pdfParse from 'pdf-parse/lib/pdf-parse.js';

const MIN_TEXT_LENGTH = 50;

export async function parsePDF(buffer) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    throw new Error('Invalid PDF buffer');
  }

  const data = await pdfParse(buffer);
  const text = (data.text || '').replace(/\s+/g, ' ').trim();

  if (text.length < MIN_TEXT_LENGTH) {
    throw new Error(
      'Could not extract enough text from the PDF. Ensure the resume is text-based, not a scanned image.'
    );
  }

  return text;
}

export default { parsePDF };
