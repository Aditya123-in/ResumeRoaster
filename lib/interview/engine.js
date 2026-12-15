// The mock interview as a small state machine.
//
//   start ──► ask main question ──► answer ──► evaluate
//                  ▲                              │
//                  │        follow-up needed? ────┤ yes ──► ask follow-up ──► answer ──► evaluate ──┐
//                  │                              │ no                                              │
//                  └──── more questions? ◄────────┴─────────────────────────────────────────────────┘
//                              │ no
//                              ▼
//                    compute scores in code ──► LLM writes report ──► completed
//
// The engine doesn't know about Gemini or Prisma: both are passed in
// (`llm` and `store`), so the whole flow can be tested with fakes.

import { validatePlan, validateEvaluation, validateReport } from "./validate.js";
import { computeResults } from "./scoring.js";

export const QUESTION_COUNTS = [3, 5, 7];
export const DIFFICULTIES = ["entry", "intermediate", "senior"];
export const MAX_FOLLOW_UPS_PER_QUESTION = 1;
export const MAX_ANSWER_CHARS = 4000;

export class InterviewError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = "InterviewError";
    this.status = status;
  }
}

/** How many questions of each type: e.g. 5 -> 2 project, 2 technical, 1 behavioral. */
export function questionMix(count) {
  const behavioral = count >= 3 ? 1 : 0;
  const project = Math.round(count * 0.4);
  return { project, technical: count - project - behavioral, behavioral };
}

/** Max follow-ups across the whole interview, so it doesn't drag on. */
export function maxTotalFollowUps(count) {
  return Math.ceil(count / 2);
}

function pendingTurn(interview) {
  return [...interview.turns].reverse().find((t) => t.answer == null) || null;
}

/** Decide what happens after an evaluated answer. Pure function. */
export function decideNext({ interview, turn, evaluation }) {
  const total = interview.plan.questions.length;
  const followUpsForQuestion = interview.turns.filter(
    (t) => t.questionIndex === turn.questionIndex && t.kind === "follow_up"
  ).length;

  if (
    turn.kind === "main" &&
    evaluation.followUp.needed &&
    followUpsForQuestion < MAX_FOLLOW_UPS_PER_QUESTION &&
    interview.followUpsUsed < maxTotalFollowUps(total)
  ) {
    return { type: "follow_up", question: evaluation.followUp.question };
  }
  if (turn.questionIndex + 1 < total) return { type: "next", index: turn.questionIndex + 1 };
  return { type: "complete" };
}

/** What the browser is allowed to see. Grades stay hidden until the interview ends, like a real one. */
export function publicState(interview) {
  const pending = interview.status === "in_progress" ? pendingTurn(interview) : null;
  return {
    id: interview.id,
    role: interview.plan.role,
    status: interview.status,
    settings: interview.settings,
    progress: {
      question: Math.min(interview.currentIndex + 1, interview.plan.questions.length),
      total: interview.plan.questions.length,
    },
    transcript: interview.turns
      .filter((t) => t.answer != null)
      .map((t) => ({ kind: t.kind, category: t.category, question: t.question, answer: t.answer })),
    currentQuestion: pending
      ? { kind: pending.kind, category: pending.category, question: pending.question }
      : null,
  };
}

export async function startInterview({ resumeText, jobDescription, questionCount = 5, difficulty = "entry", userId = null, llm, store }) {
  if (!QUESTION_COUNTS.includes(questionCount)) throw new InterviewError(`questionCount must be one of ${QUESTION_COUNTS.join(", ")}`);
  if (!DIFFICULTIES.includes(difficulty)) throw new InterviewError(`difficulty must be one of ${DIFFICULTIES.join(", ")}`);

  const mix = questionMix(questionCount);
  const plan = validatePlan(
    await llm.generatePlan({ resumeText, jobDescription, mix, questionCount, difficulty }),
    questionCount
  );

  const interview = await store.createInterview({
    userId,
    resumeText,
    jobDescription,
    plan,
    settings: { questionCount: plan.questions.length, difficulty },
  });
  const first = plan.questions[0];
  await store.addTurn(interview.id, { questionIndex: 0, kind: "main", category: first.category, question: first.question });

  return publicState(await store.getInterview(interview.id));
}

export async function submitAnswer({ interviewId, answer, userId = null, llm, store }) {
  const interview = await loadOwned(store, interviewId, userId);
  if (interview.status !== "in_progress") throw new InterviewError("This interview has already finished", 409);

  const text = typeof answer === "string" ? answer.trim() : "";
  if (!text) throw new InterviewError("Answer cannot be empty");
  if (text.length > MAX_ANSWER_CHARS) throw new InterviewError(`Answers are limited to ${MAX_ANSWER_CHARS} characters`);

  const turn = pendingTurn(interview);
  if (!turn) throw new InterviewError("There is no question waiting for an answer", 409);

  const mainQuestion = interview.plan.questions[turn.questionIndex];
  const previous = turn.kind === "follow_up"
    ? interview.turns.find((t) => t.questionIndex === turn.questionIndex && t.kind === "main")
    : null;

  const evaluation = validateEvaluation(
    await llm.evaluateAnswer({
      role: interview.plan.role,
      difficulty: interview.settings.difficulty,
      question: turn.question,
      kind: turn.kind,
      expectedPoints: mainQuestion.expectedPoints,
      previous: previous ? { question: previous.question, answer: previous.answer } : null,
      answer: text,
      allowFollowUp: turn.kind === "main",
    })
  );

  // Save only if this turn is still unanswered. Protects against a double
  // click or two tabs submitting at once: the second submit loses.
  const saved = await store.saveAnswer(turn.id, { answer: text, evaluation });
  if (!saved) throw new InterviewError("This question was already answered", 409);

  const updated = await store.getInterview(interviewId);
  const next = decideNext({ interview: updated, turn, evaluation });

  if (next.type === "follow_up") {
    await store.addTurn(interviewId, { questionIndex: turn.questionIndex, kind: "follow_up", category: turn.category, question: next.question });
    await store.updateInterview(interviewId, { followUpsUsed: updated.followUpsUsed + 1 });
  } else if (next.type === "next") {
    const q = updated.plan.questions[next.index];
    await store.addTurn(interviewId, { questionIndex: next.index, kind: "main", category: q.category, question: q.question });
    await store.updateInterview(interviewId, { currentIndex: next.index });
  } else {
    return { completed: true, state: await finishInterview({ interviewId, userId, llm, store }) };
  }

  return { completed: false, state: publicState(await store.getInterview(interviewId)) };
}

export async function finishInterview({ interviewId, userId = null, llm, store }) {
  const interview = await loadOwned(store, interviewId, userId);
  if (interview.status === "completed") return publicState(interview);

  const results = computeResults(interview.plan.questions, interview.turns);

  let report = null;
  if (results.questionsAnswered > 0) {
    try {
      report = validateReport(await llm.writeReport({ role: interview.plan.role, results }));
    } catch (error) {
      // The scores are already computed; a failed summary shouldn't lose the interview.
      console.error("Report generation failed:", error.message);
    }
  }

  await store.updateInterview(interviewId, {
    status: "completed",
    overallScore: results.overallScore,
    results,
    report,
    completedAt: new Date(),
  });
  return publicState(await store.getInterview(interviewId));
}

/** Signed-in users' interviews are private to them; guest interviews are reachable only by their unguessable id. */
export async function loadOwned(store, interviewId, userId) {
  const interview = await store.getInterview(interviewId);
  if (!interview) throw new InterviewError("Interview not found", 404);
  if (interview.userId && interview.userId !== userId) throw new InterviewError("Interview not found", 404);
  return interview;
}
