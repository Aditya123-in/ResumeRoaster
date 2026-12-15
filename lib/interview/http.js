// Small helpers shared by the interview API routes.
import { getServerSession } from 'next-auth';
import { authOptions } from '../../pages/api/auth/[...nextauth]';
import { InterviewError } from './engine.js';
import { InvalidLLMOutput } from './validate.js';

/**
 * The signed-in user's id, or null for guests. If the auth setup is broken
 * (e.g. NEXTAUTH_SECRET missing), treat the visitor as a guest instead of
 * failing: they can still use their guest interviews.
 */
export async function currentUserId(req, res) {
  try {
    const session = await getServerSession(req, res, authOptions);
    return session?.user?.id ?? null;
  } catch (error) {
    console.error('Session check failed, continuing as guest:', error.message);
    return null;
  }
}

export function sendError(res, error, fallback = 'Something went wrong. Please try again.') {
  if (error instanceof InterviewError) {
    return res.status(error.status).json({ error: error.message });
  }
  if (error?.status === 503) {
    return res.status(503).json({ error: error.message });
  }
  if (error instanceof InvalidLLMOutput || error instanceof SyntaxError) {
    console.error('AI output error:', error.message);
    return res.status(502).json({ error: 'The AI returned an unexpected response. Please try again.' });
  }
  console.error('Interview API error:', error);
  return res.status(500).json({ error: fallback });
}
