// Shared helpers for multipart uploads (resume PDF + text fields).
import formidable from 'formidable';

// 4 MB, not more: Vercel rejects request bodies over ~4.5 MB before our code runs.
export const MAX_FILE_SIZE = 4 * 1024 * 1024;
export const MIN_JOB_DESC_LENGTH = 20;
export const MAX_JOB_DESC_LENGTH = 10000;

export function parseForm(req) {
  return new Promise((resolve, reject) => {
    const form = formidable({ maxFileSize: MAX_FILE_SIZE, maxFiles: 1, allowEmptyFiles: false });
    form.parse(req, (err, fields, files) => (err ? reject(err) : resolve({ fields, files })));
  });
}

export function getFieldValue(fields, name) {
  const value = fields[name];
  if (Array.isArray(value)) return value[0]?.trim() ?? '';
  return value?.trim() ?? '';
}

export function getUploadedFile(files) {
  const file = files.resume ?? files.file;
  if (!file) return null;
  return Array.isArray(file) ? file[0] : file;
}

export function isPdf(mimetype, filename) {
  if (['application/pdf', 'application/x-pdf'].includes(mimetype)) return true;
  return filename?.toLowerCase().endsWith('.pdf');
}

/** Returns an error message, or null if the job description is acceptable. */
export function checkJobDescription(jobDescription) {
  if (!jobDescription || jobDescription.length < MIN_JOB_DESC_LENGTH) {
    return `Job description is required (minimum ${MIN_JOB_DESC_LENGTH} characters)`;
  }
  if (jobDescription.length > MAX_JOB_DESC_LENGTH) {
    return `Job description must be under ${MAX_JOB_DESC_LENGTH} characters`;
  }
  return null;
}
