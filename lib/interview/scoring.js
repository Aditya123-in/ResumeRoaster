// Scoring is done in code, not by the LLM.
//
// The LLM only grades each answer on three criteria, each 0-4, against a
// written rubric. This file turns those grades into percentages with fixed
// weights, so the final score is consistent and explainable:
// "your overall score is the average of your per-question scores, and each
// question is 50% correctness, 30% depth, 20% clarity".

export const CRITERIA = ["correctness", "depth", "clarity"];

export const WEIGHTS = { correctness: 0.5, depth: 0.3, clarity: 0.2 };

// Shown to the LLM so every grade means the same thing every time.
export const RUBRIC = {
  correctness: {
    0: "Wrong, irrelevant, or no real answer",
    1: "Mostly incorrect or very vague",
    2: "Partly correct, with notable errors or gaps",
    3: "Correct with minor gaps",
    4: "Fully correct and precise",
  },
  depth: {
    0: "No detail at all",
    1: "Surface-level, generic statements only",
    2: "Some specifics, but misses the why or the trade-offs",
    3: "Specific: explains reasoning or gives a concrete example",
    4: "Deep: reasoning, trade-offs and concrete details or numbers",
  },
  clarity: {
    0: "Incoherent",
    1: "Hard to follow",
    2: "Understandable but disorganised",
    3: "Clear and organised",
    4: "Very clear, well structured and concise",
  },
};

/** One answer's grades -> 0-100. */
export function answerScore(scores) {
  const total = CRITERIA.reduce((sum, c) => sum + (scores[c] / 4) * WEIGHTS[c], 0);
  return Math.round(total * 100);
}

/**
 * Per-question and overall results from the interview turns.
 * A question's score is the average of its main answer and its follow-up
 * answer (if one was asked), so a good follow-up can recover a weak start.
 * Questions never reached (interview ended early) are listed but not scored.
 */
export function computeResults(plan, turns) {
  const perQuestion = plan.map((q, index) => {
    const answered = turns.filter((t) => t.questionIndex === index && t.evaluation);
    const scores = answered.map((t) => answerScore(t.evaluation.scores));
    return {
      index,
      category: q.category,
      question: q.question,
      answered: answered.length > 0,
      score: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
      turns: answered.map((t) => ({
        kind: t.kind,
        question: t.question,
        answer: t.answer,
        scores: t.evaluation.scores,
        feedback: t.evaluation.feedback,
        score: answerScore(t.evaluation.scores),
      })),
    };
  });

  const scored = perQuestion.filter((q) => q.score !== null);
  const overallScore = scored.length
    ? Math.round(scored.reduce((sum, q) => sum + q.score, 0) / scored.length)
    : 0;

  const allEvaluated = turns.filter((t) => t.evaluation);
  const criteriaAverages = Object.fromEntries(
    CRITERIA.map((c) => [
      c,
      allEvaluated.length
        ? Math.round((allEvaluated.reduce((s, t) => s + t.evaluation.scores[c], 0) / allEvaluated.length) * 10) / 10
        : null,
    ])
  );

  return {
    overallScore,
    questionsAnswered: scored.length,
    questionsTotal: plan.length,
    criteriaAverages,
    perQuestion,
  };
}
