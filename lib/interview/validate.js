// The LLM's JSON is never trusted as-is. Every response is checked and cleaned
// here: wrong types, missing fields and out-of-range numbers are either fixed
// (clamped, trimmed) or rejected, so bad output can't reach the database.

import { CRITERIA } from "./scoring.js";

export class InvalidLLMOutput extends Error {
  constructor(message) {
    super(`Invalid AI response: ${message}`);
    this.name = "InvalidLLMOutput";
  }
}

const CATEGORIES = ["project", "technical", "behavioral"];

function str(value, field, { max = 1000, required = true } = {}) {
  if (typeof value !== "string" || !value.trim()) {
    if (required) throw new InvalidLLMOutput(`"${field}" must be a non-empty string`);
    return "";
  }
  return value.trim().slice(0, max);
}

function strList(value, field, { maxItems = 10, max = 400 } = {}) {
  if (!Array.isArray(value)) throw new InvalidLLMOutput(`"${field}" must be a list`);
  return value.filter((v) => typeof v === "string" && v.trim()).slice(0, maxItems).map((v) => v.trim().slice(0, max));
}

/** 0-4 integer; numbers outside the range are clamped, non-numbers rejected. */
function grade(value, field) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new InvalidLLMOutput(`"${field}" must be a number 0-4`);
  return Math.min(4, Math.max(0, Math.round(n)));
}

export function validatePlan(raw, expectedCount) {
  if (!raw || typeof raw !== "object") throw new InvalidLLMOutput("plan must be an object");
  if (!Array.isArray(raw.questions) || raw.questions.length === 0) {
    throw new InvalidLLMOutput("plan has no questions");
  }

  const questions = raw.questions.slice(0, expectedCount).map((q, i) => ({
    category: CATEGORIES.includes(q?.category) ? q.category : "technical",
    question: str(q?.question, `questions[${i}].question`, { max: 600 }),
    // Kept for grading; never shown to the candidate during the interview.
    expectedPoints: strList(q?.expectedPoints ?? [], `questions[${i}].expectedPoints`, { maxItems: 6, max: 300 }),
  }));

  return { role: str(raw.role, "role", { max: 120, required: false }) || "the role", questions };
}

export function validateEvaluation(raw) {
  if (!raw || typeof raw !== "object") throw new InvalidLLMOutput("evaluation must be an object");
  const scores = Object.fromEntries(CRITERIA.map((c) => [c, grade(raw.scores?.[c], `scores.${c}`)]));

  const wantsFollowUp = raw.followUp?.needed === true;
  const followUpQuestion = wantsFollowUp ? str(raw.followUp?.question, "followUp.question", { max: 500, required: false }) : "";

  return {
    scores,
    feedback: str(raw.feedback, "feedback", { max: 600 }),
    // A follow-up only counts if the model actually wrote one.
    followUp: followUpQuestion ? { needed: true, question: followUpQuestion } : { needed: false },
  };
}

export function validateReport(raw) {
  if (!raw || typeof raw !== "object") throw new InvalidLLMOutput("report must be an object");
  return {
    summary: str(raw.summary, "summary", { max: 800 }),
    strengths: strList(raw.strengths ?? [], "strengths", { maxItems: 5 }),
    weakTopics: strList(raw.weakTopics ?? [], "weakTopics", { maxItems: 5 }),
    nextSteps: strList(raw.nextSteps ?? [], "nextSteps", { maxItems: 5 }),
    sampleAnswer: raw.sampleAnswer && typeof raw.sampleAnswer === "object"
      ? {
          question: str(raw.sampleAnswer.question, "sampleAnswer.question", { max: 600, required: false }),
          answer: str(raw.sampleAnswer.answer, "sampleAnswer.answer", { max: 2500, required: false }),
        }
      : null,
  };
}
