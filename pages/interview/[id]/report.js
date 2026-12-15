import React from 'react';
import Link from 'next/link';
import { currentUserId } from '../../../lib/interview/http.js';
import Header from '../../../components/Header';
import ScoreCircle from '../../../components/ScoreCircle';
import FeedbackCard from '../../../components/FeedbackCard';
import CategoryBadge from '../../../components/CategoryBadge';
import { CRITERIA, WEIGHTS } from '../../../lib/interview/scoring.js';

function scoreColor(score) {
  if (score === null) return 'text-gray-400';
  return score >= 75 ? 'text-green-600' : score >= 50 ? 'text-yellow-600' : 'text-red-600';
}

export default function InterviewReport({ interview, error }) {
  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <main className="mx-auto max-w-3xl px-4 py-10">
          <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center text-red-700">
            {error} <Link href="/interview" className="ml-2 text-brand-600 hover:underline">Start a new interview</Link>
          </div>
        </main>
      </div>
    );
  }

  const { results, report } = interview;

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Interview Report</h1>
          <p className="mt-1 text-sm text-gray-500">
            {interview.role} · {interview.difficulty} level · {new Date(interview.createdAt).toLocaleDateString()}
          </p>
        </div>

        <section className="mb-6 rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
          <div className="flex flex-col items-center gap-8 sm:flex-row sm:justify-center">
            <ScoreCircle score={results.overallScore} label="Interview Score" />
            <div className="w-full max-w-xs space-y-3">
              {CRITERIA.map((c) => {
                const avg = results.criteriaAverages[c];
                return (
                  <div key={c}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="font-medium capitalize text-gray-700">{c} <span className="text-xs font-normal text-gray-400">({Math.round(WEIGHTS[c] * 100)}%)</span></span>
                      <span className="text-gray-600">{avg ?? '-'} / 4</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-200">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${((avg ?? 0) / 4) * 100}%` }} />
                    </div>
                  </div>
                );
              })}
              <p className="pt-1 text-xs text-gray-500">
                Answered {results.questionsAnswered} of {results.questionsTotal} questions.
              </p>
            </div>
          </div>
          {report?.summary && <p className="mt-6 text-center text-gray-700">{report.summary}</p>}
        </section>

        {report && (
          <div className="mb-6 space-y-6">
            <FeedbackCard title="What went well" items={report.strengths} variant="strengths" />
            <FeedbackCard title="Topics to revise" items={report.weakTopics} variant="weaknesses" />
            <FeedbackCard title="Next steps" items={report.nextSteps} variant="suggestions" />
          </div>
        )}

        <h2 className="mb-3 mt-10 text-lg font-semibold text-gray-900">Question by question</h2>
        <div className="space-y-4">
          {results.perQuestion.map((q) => (
            <details key={q.index} className="group rounded-xl border border-gray-200 bg-white shadow-sm" open={q.index === 0}>
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 p-4">
                <div>
                  <CategoryBadge category={q.category} />
                  <p className="mt-2 text-sm font-medium text-gray-900">{q.question}</p>
                </div>
                <span className={`shrink-0 text-lg font-bold ${scoreColor(q.score)}`}>{q.score === null ? 'Skipped' : q.score}</span>
              </summary>
              <div className="space-y-4 border-t border-gray-100 p-4">
                {q.turns.length === 0 && <p className="text-sm text-gray-500">Not answered.</p>}
                {q.turns.map((t, i) => (
                  <div key={i} className="space-y-2">
                    {t.kind === 'follow_up' && (
                      <p className="text-sm text-gray-700"><CategoryBadge followUp /> <span className="ml-1">{t.question}</span></p>
                    )}
                    <p className="whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm text-gray-700">{t.answer}</p>
                    <p className="text-xs text-gray-500">
                      Correctness {t.scores.correctness}/4 · Depth {t.scores.depth}/4 · Clarity {t.scores.clarity}/4 → {t.score}/100
                    </p>
                    <p className="text-sm text-gray-700">{t.feedback}</p>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>

        {report?.sampleAnswer?.answer && (
          <section className="mt-10 rounded-xl border border-blue-200 bg-blue-50 p-6">
            <h2 className="text-lg font-semibold text-blue-900">A stronger answer to your weakest question</h2>
            <p className="mt-2 text-sm font-medium text-blue-900">{report.sampleAnswer.question}</p>
            <p className="mt-3 whitespace-pre-wrap text-sm text-blue-950">{report.sampleAnswer.answer}</p>
          </section>
        )}

        <div className="mt-10 flex justify-center gap-6 text-sm">
          <Link href="/interview" className="text-brand-600 hover:underline">Start another interview</Link>
          <Link href="/interviews" className="text-brand-600 hover:underline">All my interviews</Link>
        </div>
      </main>
    </div>
  );
}

export async function getServerSideProps({ params, req, res }) {
  const { default: prisma } = await import('../../../lib/db');
  try {
    const userId = await currentUserId(req, res);
    const interview = await prisma.interview.findUnique({ where: { id: params.id } });

    // Signed-in users' interviews are private to them.
    if (!interview || (interview.userId && interview.userId !== userId)) {
      return { props: { interview: null, error: 'Interview not found.' } };
    }
    if (interview.status !== 'completed') {
      return { redirect: { destination: `/interview/${params.id}`, permanent: false } };
    }

    return {
      props: {
        error: null,
        interview: {
          role: interview.plan.role,
          difficulty: interview.settings.difficulty,
          createdAt: interview.createdAt.toISOString(),
          results: interview.results,
          report: interview.report,
        },
      },
    };
  } catch (e) {
    console.error('Report load error:', e);
    return { props: { interview: null, error: 'Failed to load the report.' } };
  }
}
