import fs from 'fs/promises';
import { parsePDF } from '../../../lib/pdfParser';
import { parseForm, getFieldValue, getUploadedFile, isPdf, checkJobDescription, MAX_FILE_SIZE } from '../../../lib/formUpload';
import { startInterview, QUESTION_COUNTS, DIFFICULTIES } from '../../../lib/interview/engine.js';
import { geminiInterviewLLM } from '../../../lib/interview/llm.js';
import { prismaInterviewStore } from '../../../lib/interview/store.js';
import { currentUserId, sendError } from '../../../lib/interview/http.js';

export const config = { api: { bodyParser: false }, maxDuration: 60 };

// POST multipart: resume (PDF), jobDescription, questionCount (3|5|7), difficulty (entry|intermediate|senior)
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({ error: 'Gemini API key is not configured' });
  }

  let tempFilePath = null;
  try {
    const { fields, files } = await parseForm(req);
    const jobDescription = getFieldValue(fields, 'jobDescription');
    const jdError = checkJobDescription(jobDescription);
    if (jdError) return res.status(400).json({ error: jdError });

    const questionCount = Number(getFieldValue(fields, 'questionCount') || 5);
    const difficulty = getFieldValue(fields, 'difficulty') || 'entry';
    if (!QUESTION_COUNTS.includes(questionCount)) return res.status(400).json({ error: 'Choose 3, 5 or 7 questions' });
    if (!DIFFICULTIES.includes(difficulty)) return res.status(400).json({ error: 'Invalid difficulty' });

    const file = getUploadedFile(files);
    if (!file) return res.status(400).json({ error: 'Resume PDF is required' });
    if (!isPdf(file.mimetype, file.originalFilename)) return res.status(400).json({ error: 'Only PDF files are accepted' });

    tempFilePath = file.filepath;
    const buffer = await fs.readFile(tempFilePath);
    if (buffer.length > MAX_FILE_SIZE) return res.status(400).json({ error: 'PDF file exceeds the 5 MB size limit' });

    const resumeText = await parsePDF(buffer);
    const state = await startInterview({
      resumeText,
      jobDescription,
      questionCount,
      difficulty,
      userId: await currentUserId(req, res),
      llm: geminiInterviewLLM,
      store: prismaInterviewStore,
    });
    return res.status(201).json(state);
  } catch (error) {
    if (error.message?.includes('maxFileSize')) return res.status(400).json({ error: 'PDF file exceeds the 5 MB size limit' });
    if (error.message?.includes('extract enough text')) return res.status(422).json({ error: error.message });
    return sendError(res, error, 'Could not start the interview. Please try again.');
  } finally {
    if (tempFilePath) await fs.unlink(tempFilePath).catch(() => {});
  }
}
