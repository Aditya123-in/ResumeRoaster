import React from 'react';
import Link from 'next/link';
import { currentUserId } from '../lib/interview/http.js';
import Header from '../components/Header';
import ScoreBars from '../components/ScoreBars';

export default function MyInterviews({ interviews, signedIn }) {
  const completed = interviews.filter((i) => i.overallScore !== null).reverse();
  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold text-gray-900">My Interviews</h1>

        {!signedIn && <p className="mt-4 text-gray-600">Sign in with Google to keep a history of your interviews.</p>}
        {signedIn && interviews.length === 0 && (
          <p className="mt-4 text-gray-600">No interviews yet. <Link href="/interview" className="text-brand-600 hover:underline">Start one</Link>.</p>
        )}

        {completed.length >= 2 && (
          <ScoreBars
            title="Your scores over time"
            items={completed.map((i) => ({ id: i.id, score: i.overallScore, label: new Date(i.createdAt).toLocaleDateString() }))}
          />
        )}

        <ul className="mt-6 space-y-3">
          {interviews.map((i) => (
            <li key={i.id}>
              <Link
                href={i.status === 'completed' ? `/interview/${i.id}/report` : `/interview/${i.id}`}
                className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4 shadow-sm hover:border-brand-400"
              >
                <div>
                  <p className="font-medium text-gray-900">{i.role}</p>
                  <p className="text-sm text-gray-500">
                    {new Date(i.createdAt).toLocaleDateString()} · {i.questionCount} questions · {i.difficulty}
                  </p>
                </div>
                {i.status === 'completed'
                  ? <span className="text-xl font-bold text-gray-900">{i.overallScore}</span>
                  : <span className="rounded-full bg-yellow-50 px-2.5 py-1 text-xs font-medium text-yellow-700">In progress</span>}
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

export async function getServerSideProps({ req, res }) {
  const userId = await currentUserId(req, res);
  if (!userId) return { props: { interviews: [], signedIn: false } };

  const { prismaInterviewStore } = await import('../lib/interview/store.js');
  const rows = await prismaInterviewStore.listForUser(userId);
  return {
    props: {
      signedIn: true,
      interviews: rows.map((r) => ({
        id: r.id,
        status: r.status,
        overallScore: r.overallScore,
        role: r.plan?.role ?? 'Interview',
        questionCount: r.settings?.questionCount ?? null,
        difficulty: r.settings?.difficulty ?? '',
        createdAt: r.createdAt.toISOString(),
      })),
    },
  };
}
