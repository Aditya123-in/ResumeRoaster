import React from 'react';
import Link from 'next/link';
import prisma from '../../lib/db';
import Header from '../../components/Header';
import ScoreCircle from '../../components/ScoreCircle';
import FeedbackCard from '../../components/FeedbackCard';

export default function FeedbackPage({ roast, error }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        {error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center">
            <p className="text-red-700">{error}</p>
            <Link href="/upload" className="mt-4 inline-block text-sm text-brand-600 hover:underline">
              ← Back to upload
            </Link>
          </div>
        ) : (
          <>
            <div className="mb-8 text-center">
              <h1 className="text-2xl font-bold text-gray-900">Saved Feedback</h1>
              <p className="mt-1 text-sm text-gray-500">
                Generated on {new Date(roast.createdAt).toLocaleDateString()}
              </p>
            </div>

            <div className="mb-8 flex flex-col items-center rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
              <ScoreCircle score={roast.score} />
            </div>

            <div className="space-y-6">
              <FeedbackCard title="Strengths" items={roast.strengths} variant="strengths" />
              <FeedbackCard title="Weaknesses" items={roast.weaknesses} variant="weaknesses" />
              <FeedbackCard
                title="Improvement Suggestions"
                items={roast.improvementSuggestions}
                variant="suggestions"
              />
            </div>

            <div className="mt-8 text-center">
              <Link href="/upload" className="text-sm text-brand-600 hover:underline">
                ← Roast another resume
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export async function getServerSideProps({ params }) {
  try {
    const roast = await prisma.roast.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        score: true,
        strengths: true,
        weaknesses: true,
        improvementSuggestions: true,
        createdAt: true,
      },
    });

    if (!roast) {
      return {
        props: { roast: null, error: 'Feedback not found.' },
      };
    }

    return {
      props: {
        roast: {
          ...roast,
          createdAt: roast.createdAt.toISOString(),
        },
        error: null,
      },
    };
  } catch {
    return {
      props: { roast: null, error: 'Failed to load feedback.' },
    };
  }
}
