// In-memory stand-ins for the database and Gemini, so tests need no keys or network.
export function memoryStore() {
  const interviews = new Map();
  const turns = new Map();
  let seq = 0;
  const clone = (x) => structuredClone(x);
  const store = {
    async createInterview(data) {
      const id = `int_${++seq}`;
      interviews.set(id, { id, status: "in_progress", currentIndex: 0, followUpsUsed: 0, overallScore: null, results: null, report: null, createdAt: seq, ...clone(data) });
      return { id };
    },
    async getInterview(id) {
      const i = interviews.get(id);
      if (!i) return null;
      return clone({ ...i, turns: [...turns.values()].filter((t) => t.interviewId === id).sort((a, b) => a.createdAt - b.createdAt) });
    },
    async addTurn(interviewId, t) {
      const id = `turn_${++seq}`;
      turns.set(id, { id, interviewId, answer: null, evaluation: null, createdAt: seq, ...clone(t) });
      return { id };
    },
    async saveAnswer(turnId, { answer, evaluation }) {
      const t = turns.get(turnId);
      if (!t || t.answer != null) return false;
      Object.assign(t, { answer, evaluation: clone(evaluation) });
      return true;
    },
    async updateInterview(id, data) { Object.assign(interviews.get(id), clone(data)); },
  };
  return store;
}

export function fakeLLM({ grades = [], followUps = [], badEvaluation = false, reportFails = false } = {}) {
  const calls = { plan: 0, evaluate: [], report: 0 };
  let n = 0;
  return {
    calls,
    async generatePlan({ questionCount, mix }) {
      calls.plan++;
      const cats = [...Array(mix.project).fill("project"), ...Array(mix.technical).fill("technical"), ...Array(mix.behavioral).fill("behavioral")];
      return { role: "Backend Engineer", questions: cats.map((c, i) => ({ category: c, question: `Q${i + 1} (${c})?`, expectedPoints: ["point a", "point b"] })) };
    },
    async evaluateAnswer(args) {
      calls.evaluate.push(args);
      if (badEvaluation) return { scores: { correctness: "high" }, feedback: "" };
      const g = grades[n] ?? [3, 3, 3];
      const wantFollow = args.allowFollowUp && followUps[n];
      n++;
      return {
        scores: { correctness: g[0], depth: g[1], clarity: g[2] },
        feedback: "ok",
        followUp: wantFollow ? { needed: true, question: `Follow-up on ${args.question}` } : { needed: false },
      };
    },
    async writeReport() {
      calls.report++;
      if (reportFails) throw new Error("model overloaded");
      return { summary: "Good.", strengths: ["clear"], weakTopics: ["caching"], nextSteps: ["revise"], sampleAnswer: { question: "Q", answer: "A" } };
    },
  };
}
