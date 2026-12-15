// Run with: npm test   (no database or API key needed)
import { test } from "node:test";
import assert from "node:assert/strict";
import { startInterview, submitAnswer, finishInterview, questionMix, decideNext, InterviewError } from "../lib/interview/engine.js";
import { answerScore, computeResults } from "../lib/interview/scoring.js";
import { validateEvaluation, validatePlan, InvalidLLMOutput } from "../lib/interview/validate.js";
import { memoryStore, fakeLLM } from "./fakes.mjs";

const base = { resumeText: "Built a RAG chatbot...", jobDescription: "Backend engineer with Node.js" };

test("question mix", () => {
  assert.deepEqual(questionMix(3), { project: 1, technical: 1, behavioral: 1 });
  assert.deepEqual(questionMix(5), { project: 2, technical: 2, behavioral: 1 });
  assert.deepEqual(questionMix(7), { project: 3, technical: 3, behavioral: 1 });
});

test("answer score uses fixed weights (50/30/20)", () => {
  assert.equal(answerScore({ correctness: 4, depth: 4, clarity: 4 }), 100);
  assert.equal(answerScore({ correctness: 0, depth: 0, clarity: 0 }), 0);
  assert.equal(answerScore({ correctness: 4, depth: 0, clarity: 0 }), 50);
  assert.equal(answerScore({ correctness: 2, depth: 2, clarity: 4 }), 60);
});

test("full interview: questions in order, one follow-up, then a report", async () => {
  const store = memoryStore();
  // answer 1 gets a follow-up; follow-ups requested later are limited by the caps
  const llm = fakeLLM({ grades: [[2, 1, 3], [4, 3, 3], [3, 3, 3], [4, 4, 4]], followUps: [true, false, false, false] });

  let state = await startInterview({ ...base, questionCount: 3, llm, store });
  assert.equal(state.currentQuestion.question, "Q1 (project)?");
  assert.deepEqual(state.progress, { question: 1, total: 3 });

  let r = await submitAnswer({ interviewId: state.id, answer: "My first answer", llm, store });
  assert.equal(r.completed, false);
  assert.equal(r.state.currentQuestion.kind, "follow_up");
  assert.equal(r.state.progress.question, 1, "still on question 1 during the follow-up");
  assert.equal(r.state.transcript.length, 1);
  assert.equal(r.state.transcript[0].scores, undefined, "grades are hidden until the end");

  r = await submitAnswer({ interviewId: state.id, answer: "Follow-up answer", llm, store });
  assert.equal(llm.calls.evaluate[1].kind, "follow_up");
  assert.equal(llm.calls.evaluate[1].previous.answer, "My first answer", "grader sees the original answer");
  assert.equal(r.state.currentQuestion.question, "Q2 (technical)?");

  r = await submitAnswer({ interviewId: state.id, answer: "Answer 2", llm, store });
  r = await submitAnswer({ interviewId: state.id, answer: "Answer 3", llm, store });
  assert.equal(r.completed, true);
  assert.equal(r.state.status, "completed");

  const saved = await store.getInterview(state.id);
  // Q1 = avg(score(2,1,3)=47.5->48, score(4,3,3)=87.5->88) = 68 ; Q2 = score(3,3,3) = 75 ; Q3 = 100
  assert.deepEqual(saved.results.perQuestion.map((q) => q.score), [68, 75, 100]);
  assert.equal(saved.overallScore, 81);
  assert.equal(saved.report.summary, "Good.");
});

test("follow-ups are capped per interview", async () => {
  const store = memoryStore();
  const llm = fakeLLM({ followUps: Array(20).fill(true) });
  const state = await startInterview({ ...base, questionCount: 3, llm, store });
  let r, kinds = [];
  do {
    r = await submitAnswer({ interviewId: state.id, answer: "x", llm, store });
    if (r.state.currentQuestion) kinds.push(r.state.currentQuestion.kind);
  } while (!r.completed);
  assert.equal(kinds.filter((k) => k === "follow_up").length, 2, "3 questions -> at most 2 follow-ups");
});

test("double submit: second answer to the same question is rejected", async () => {
  const store = memoryStore();
  const llm = fakeLLM();
  const state = await startInterview({ ...base, questionCount: 3, llm, store });
  const results = await Promise.allSettled([
    submitAnswer({ interviewId: state.id, answer: "first", llm, store }),
    submitAnswer({ interviewId: state.id, answer: "second", llm, store }),
  ]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(results.find((x) => x.status === "rejected").reason.status, 409);
});

test("validation: empty answer, finished interview, wrong owner", async () => {
  const store = memoryStore();
  const llm = fakeLLM();
  const state = await startInterview({ ...base, questionCount: 3, userId: "alice", llm, store });

  await assert.rejects(submitAnswer({ interviewId: state.id, answer: "   ", userId: "alice", llm, store }), /cannot be empty/);
  await assert.rejects(submitAnswer({ interviewId: state.id, answer: "hi", userId: "bob", llm, store }), (e) => e.status === 404);
  await assert.rejects(submitAnswer({ interviewId: state.id, answer: "hi", userId: null, llm, store }), (e) => e.status === 404);

  await finishInterview({ interviewId: state.id, userId: "alice", llm, store });
  await assert.rejects(submitAnswer({ interviewId: state.id, answer: "late", userId: "alice", llm, store }), (e) => e.status === 409);
});

test("ending early scores only answered questions; no report call if nothing answered", async () => {
  const store = memoryStore();
  const llm = fakeLLM({ grades: [[4, 4, 4]] });
  const a = await startInterview({ ...base, questionCount: 5, llm, store });
  await submitAnswer({ interviewId: a.id, answer: "one", llm, store });
  await finishInterview({ interviewId: a.id, llm, store });
  const saved = await store.getInterview(a.id);
  assert.equal(saved.results.questionsAnswered, 1);
  assert.equal(saved.overallScore, 100);

  const b = await startInterview({ ...base, questionCount: 3, llm, store });
  const before = llm.calls.report;
  await finishInterview({ interviewId: b.id, llm, store });
  assert.equal(llm.calls.report, before);
  assert.equal((await store.getInterview(b.id)).overallScore, 0);
});

test("a failed report still completes the interview with scores", async () => {
  const store = memoryStore();
  const llm = fakeLLM({ reportFails: true });
  const s = await startInterview({ ...base, questionCount: 3, llm, store });
  let r;
  do r = await submitAnswer({ interviewId: s.id, answer: "x", llm, store }); while (!r.completed);
  const saved = await store.getInterview(s.id);
  assert.equal(saved.status, "completed");
  assert.equal(saved.report, null);
  assert.ok(saved.overallScore > 0);
});

test("bad AI output is rejected and the question stays unanswered", async () => {
  const store = memoryStore();
  const s = await startInterview({ ...base, questionCount: 3, llm: fakeLLM(), store });
  await assert.rejects(submitAnswer({ interviewId: s.id, answer: "x", llm: fakeLLM({ badEvaluation: true }), store }), InvalidLLMOutput);
  const r = await submitAnswer({ interviewId: s.id, answer: "retry works", llm: fakeLLM(), store });
  assert.equal(r.state.transcript[0].answer, "retry works");
});

test("validators clamp grades, drop empty follow-ups, trim plans", () => {
  const e = validateEvaluation({ scores: { correctness: 7, depth: -2, clarity: 2.6 }, feedback: " fine ", followUp: { needed: true, question: "" } });
  assert.deepEqual(e.scores, { correctness: 4, depth: 0, clarity: 3 });
  assert.equal(e.followUp.needed, false, "needed:true without a question is ignored");
  assert.throws(() => validateEvaluation({ scores: { correctness: "great" }, feedback: "x" }), InvalidLLMOutput);

  const p = validatePlan({ role: "", questions: [{ category: "weird", question: "A?" }, { category: "project", question: "B?" }, { question: "C?" }] }, 2);
  assert.equal(p.questions.length, 2);
  assert.equal(p.questions[0].category, "technical");
  assert.equal(p.role, "the role");
  assert.throws(() => validatePlan({ questions: [] }, 3), InvalidLLMOutput);
});

test("decideNext never asks a second follow-up on the same question", () => {
  const interview = {
    followUpsUsed: 1,
    plan: { questions: [{}, {}, {}] },
    turns: [{ questionIndex: 0, kind: "main" }, { questionIndex: 0, kind: "follow_up" }],
  };
  const d = decideNext({ interview, turn: { questionIndex: 0, kind: "follow_up" }, evaluation: { followUp: { needed: true, question: "again?" } } });
  assert.deepEqual(d, { type: "next", index: 1 });
});

test("computeResults with no answers", () => {
  const r = computeResults([{ category: "project", question: "Q" }], []);
  assert.equal(r.overallScore, 0);
  assert.equal(r.perQuestion[0].score, null);
});
