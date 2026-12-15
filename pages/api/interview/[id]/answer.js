import { submitAnswer } from '../../../../lib/interview/engine.js';
import { geminiInterviewLLM } from '../../../../lib/interview/llm.js';
import { prismaInterviewStore } from '../../../../lib/interview/store.js';
import { currentUserId, sendError } from '../../../../lib/interview/http.js';

export const config = { maxDuration: 60 };

// POST { answer }: grade the answer, then return the next question (or completed: true).
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const result = await submitAnswer({
      interviewId: req.query.id,
      answer: req.body?.answer,
      userId: await currentUserId(req, res),
      llm: geminiInterviewLLM,
      store: prismaInterviewStore,
    });
    return res.status(200).json(result);
  } catch (error) {
    return sendError(res, error, 'Could not submit your answer. Please try again.');
  }
}
