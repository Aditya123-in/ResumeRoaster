import React from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import Header from '../components/Header';
import ScoreBars from '../components/ScoreBars';
import { currentUserId } from '../lib/interview/http.js';

function scoreClass(score) {
  return score >= 75 ? 'bg-green-50 text-green-700' : score >= 50 ? 'bg-yellow-50 text-yellow-700' : 'bg-red-50 text-red-700';
}

export default function MyRoasts({ roasts, signedIn }) {
  const chronological = [...roasts].reverse();

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">My Roasts</h1>
          {signedIn && (
            <Link href="/upload" className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700">
              New roast
            </Link>
          )}
        </div>

        {!signedIn && (
          <div className="mt-6 rounded-xl border border-gray-200 bg-white p-6 text-gray-600 shadow-sm">
            <button type="button" onClick={() => signIn('google')} className="font-medium text-brand-600 hover:underline">
              Sign in with Google
            </button>{' '}
            to keep a history of your resume roasts. Roasts made as a guest can only be opened through their link.
          </div>
        )}

        {signedIn && roasts.length === 0 && (
          <p className="mt-6 text-gray-600">
            No roasts yet. <Link href="/upload" className="text-brand-600 hover:underline">Roast your resume</Link>.
          </p>
        )}

        {chronological.length >= 2 && (
          <ScoreBars
            title="Your match scores over time"
            items={chronological.map((r) => ({ id: r.id, score: r.score, label: new Date(r.createdAt).toLocaleDateString() }))}
          />
        )}

        <ul className="mt-6 space-y-3">
          {roasts.map((r) => (
            <li key={r.id}>
              <Link
                href={`/feedback/${r.id}`}
                className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm hover:border-brand-400"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-gray-900">{r.jobTitle}</p>
                  <p className="text-sm text-gray-500">
                    {new Date(r.createdAt).toLocaleDateString()} · {r.strengthCount} strength{r.strengthCount === 1 ? '' : 's'} · {r.weaknessCount} weakness{r.weaknessCount === 1 ? '' : 'es'}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${scoreClass(r.score)}`}>{r.score}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

/** First line of the job description, shortened: there's no separate job title field. */
function jobLabel(jobDescription) {
  const firstLine = jobDescription.split('\n').map((l) => l.trim()).find(Boolean) || 'Job description';
  return firstLine.length > 80 ? `${firstLine.slice(0, 77)}...` : firstLine;
}

export async function getServerSideProps({ req, res }) {
  const userId = await currentUserId(req, res);
  if (!userId) return { props: { roasts: [], signedIn: false } };

  const { default: prisma } = await import('../lib/db');
  const rows = await prisma.roast.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
    select: { id: true, score: true, jobDescription: true, strengths: true, weaknesses: true, createdAt: true },
  });

  return {
    props: {
      signedIn: true,
      roasts: rows.map((r) => ({
        id: r.id,
        score: r.score,
        jobTitle: jobLabel(r.jobDescription),
        strengthCount: r.strengths.length,
        weaknessCount: r.weaknesses.length,
        createdAt: r.createdAt.toISOString(),
      })),
    },
  };
}
