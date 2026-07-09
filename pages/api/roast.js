import formidable from 'formidable';
import fs from 'fs/promises';
import { getServerSession } from 'next-auth';
import { authOptions } from './auth/[...nextauth]';
import prisma from '../../lib/db';
import { parsePDF } from '../../lib/pdfParser';
import { roastResume } from '../../lib/gemini';

export const config = {
  api: {
    bodyParser: false,
  },
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MIN_JOB_DESC_LENGTH = 20;
const MAX_JOB_DESC_LENGTH = 10000;

function parseForm(req) {
  return new Promise((resolve, reject) => {
    const form = formidable({
      maxFileSize: MAX_FILE_SIZE,
      maxFiles: 1,
      allowEmptyFiles: false,
    });

    form.parse(req, (err, fields, files) => {
      if (err) reject(err);
      else resolve({ fields, files });
    });
  });
}

function getFieldValue(fields, name) {
  const value = fields[name];
  if (Array.isArray(value)) return value[0]?.trim() ?? '';
  return value?.trim() ?? '';
}

function getUploadedFile(files) {
  const file = files.resume ?? files.file;
  if (!file) return null;
  return Array.isArray(file) ? file[0] : file;
}

function isPdf(mimetype, filename) {
  const allowed = ['application/pdf', 'application/x-pdf'];
  if (allowed.includes(mimetype)) return true;
  return filename?.toLowerCase().endsWith('.pdf');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: "Gemini API key is not configured",
    });
  }

  let tempFilePath = null;

  try {
    const { fields, files } = await parseForm(req);
    const jobDescription = getFieldValue(fields, 'jobDescription');

    if (!jobDescription || jobDescription.length < MIN_JOB_DESC_LENGTH) {
      return res.status(400).json({
        error: `Job description is required (minimum ${MIN_JOB_DESC_LENGTH} characters)`,
      });
    }

    if (jobDescription.length > MAX_JOB_DESC_LENGTH) {
      return res.status(400).json({
        error: `Job description must be under ${MAX_JOB_DESC_LENGTH} characters`,
      });
    }

    const uploadedFile = getUploadedFile(files);
    if (!uploadedFile) {
      return res.status(400).json({ error: 'Resume PDF is required' });
    }

    if (!isPdf(uploadedFile.mimetype, uploadedFile.originalFilename)) {
      return res.status(400).json({ error: 'Only PDF files are accepted' });
    }

    tempFilePath = uploadedFile.filepath;
    const fileBuffer = await fs.readFile(tempFilePath);

    if (fileBuffer.length > MAX_FILE_SIZE) {
      return res.status(400).json({ error: 'PDF file exceeds the 5 MB size limit' });
    }

    const resumeText = await parsePDF(fileBuffer);
    const result = await roastResume(resumeText, jobDescription);
    const session = await getServerSession(req, res, authOptions);
    const userId = session?.user?.id ?? null;
    
    const roast = await prisma.roast.create({
      data: {
        userId,
        jobDescription,
        resumeText,
        score: result.score,
        strengths: result.strengths,
        weaknesses: result.weaknesses,
        improvementSuggestions: result.improvementSuggestions,
      },
    });
    
    return res.status(200).json({
      id: roast.id,
      score: result.score,
      strengths: result.strengths,
      weaknesses: result.weaknesses,
      improvementSuggestions: result.improvementSuggestions,
    });
   
  } catch (error) {
    console.error('Roast API error:', error);

    if (error.code === 'LIMIT_FILE_SIZE' || error.message?.includes('maxFileSize')) {
      return res.status(400).json({ error: 'PDF file exceeds the 5 MB size limit' });
    }

    if (error.message?.includes('extract enough text')) {
      return res.status(422).json({ error: error.message });
    }

    if (error instanceof SyntaxError) {
      return res.status(502).json({ error: 'Failed to parse AI response. Please try again.' });
    }

    return res.status(500).json({ error: 'Failed to roast resume. Please try again.' });
  } finally {
    if (tempFilePath) {
      await fs.unlink(tempFilePath).catch(() => {});
    }
  }
}
