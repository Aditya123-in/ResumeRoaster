import { finishInterview } from '../../../../lib/interview/engine.js';
import { geminiInterviewLLM } from '../../../../lib/interview/llm.js';
import { prismaInterviewStore } from '../../../../lib/interview/store.js';
import { currentUserId, sendError } from '../../../../lib/interview/http.js';

export const config = { maxDuration: 60 };

// POST: end the interview now (scores only the questions answered so far).
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const state = await finishInterview({
      interviewId: req.query.id,
      userId: await currentUserId(req, res),
      llm: geminiInterviewLLM,
      store: prismaInterviewStore,
    });
    return res.status(200).json(state);
  } catch (error) {
    return sendError(res, error, 'Could not finish the interview. Please try again.');
  }
}
