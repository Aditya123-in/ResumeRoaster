import { loadOwned, publicState } from '../../../../lib/interview/engine.js';
import { prismaInterviewStore } from '../../../../lib/interview/store.js';
import { currentUserId, sendError } from '../../../../lib/interview/http.js';

// GET: current state (used to resume an interview after a page reload).
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const interview = await loadOwned(prismaInterviewStore, req.query.id, await currentUserId(req, res));
    return res.status(200).json(publicState(interview));
  } catch (error) {
    return sendError(res, error);
  }
}
