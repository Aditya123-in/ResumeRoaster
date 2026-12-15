// Connects the interview engine to the database through Prisma.
import prisma from "../db";

const withTurns = { turns: { orderBy: { createdAt: "asc" } } };

export const prismaInterviewStore = {
  async createInterview({ userId, resumeText, jobDescription, plan, settings }) {
    return prisma.interview.create({ data: { userId, resumeText, jobDescription, plan, settings } });
  },

  async getInterview(id) {
    return prisma.interview.findUnique({ where: { id }, include: withTurns });
  },

  async addTurn(interviewId, { questionIndex, kind, category, question }) {
    return prisma.interviewTurn.create({ data: { interviewId, questionIndex, kind, category, question } });
  },

  /** Atomic "answer only if still unanswered": returns false if someone answered first. */
  async saveAnswer(turnId, { answer, evaluation }) {
    const { count } = await prisma.interviewTurn.updateMany({
      where: { id: turnId, answer: null },
      data: { answer, evaluation, answeredAt: new Date() },
    });
    return count === 1;
  },

  async updateInterview(id, data) {
    return prisma.interview.update({ where: { id }, data });
  },

  async listForUser(userId, limit = 50) {
    return prisma.interview.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      select: { id: true, status: true, overallScore: true, plan: true, settings: true, createdAt: true, completedAt: true },
    });
  },
};
