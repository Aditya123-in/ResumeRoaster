import fs from 'fs/promises';
import { getServerSession } from 'next-auth';
import { authOptions } from './auth/[...nextauth]';
import prisma from '../../lib/db';
import { parsePDF } from '../../lib/pdfParser';
import { roastResume } from '../../lib/gemini';
import { parseForm, getFieldValue, getUploadedFile, isPdf, checkJobDescription, MAX_FILE_SIZE } from '../../lib/formUpload';

export const config = {
  api: {
    bodyParser: false,
  },
};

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

    const jdError = checkJobDescription(jobDescription);
    if (jdError) {
      return res.status(400).json({ error: jdError });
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
      return res.status(400).json({ error: 'PDF file exceeds the 4 MB size limit' });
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
      return res.status(400).json({ error: 'PDF file exceeds the 4 MB size limit' });
    }

    if (error.message?.includes('extract enough text')) {
      return res.status(422).json({ error: error.message });
    }

    if (error instanceof SyntaxError) {
      return res.status(502).json({ error: 'Failed to parse AI response. Please try again.' });
    }

    if (error?.status === 503) {
      return res.status(503).json({ error: error.message });
    }

    return res.status(500).json({ error: 'Failed to roast resume. Please try again.' });
  } finally {
    if (tempFilePath) {
      await fs.unlink(tempFilePath).catch(() => {});
    }
  }
}
