import React, { useState } from 'react';
import { useSession, signIn } from 'next-auth/react';
import Link from 'next/link';
import Header from '../components/Header';
import UploadDropzone from '../components/UploadDropzone';
import ScoreCircle from '../components/ScoreCircle';
import FeedbackCard from '../components/FeedbackCard';

export default function UploadPage() {
  const { data: session } = useSession();
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [jobDescription, setJobDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const handleFileSelect = (selectedFile, err) => {
    setFile(selectedFile);
    setFileError(err);
    if (err) setFile(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!file) {
      setError('Please upload a resume PDF');
      return;
    }

    if (jobDescription.trim().length < 20) {
      setError('Job description must be at least 20 characters');
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('resume', file);
      formData.append('jobDescription', jobDescription.trim());

      const response = await fetch('/api/roast', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Something went wrong');
      }

      setResult(data);
    } catch (err) {
      setError(err.message || 'Failed to roast resume');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900">Roast My Resume</h1>
          <p className="mt-2 text-gray-600">
            Upload your resume and paste a job description to get brutally honest AI feedback.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Resume (PDF)
            </label>
            <UploadDropzone
              file={file}
              onFileSelect={handleFileSelect}
              disabled={loading}
            />
            {fileError && (
              <p className="mt-2 text-sm text-red-600">{fileError}</p>
            )}
          </div>

          <div>
            <label htmlFor="jobDescription" className="mb-2 block text-sm font-medium text-gray-700">
              Job Description
            </label>
            <textarea
              id="jobDescription"
              rows={8}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              disabled={loading}
              placeholder="Paste the full job description here..."
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-gray-100"
            />
            <p className="mt-1 text-xs text-gray-500">
              {jobDescription.length} / 10,000 characters (minimum 20)
            </p>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                Roasting your resume...
              </>
            ) : (
              'Get Roasted'
            )}
          </button>
        </form>

        {result && (
          <section className="mt-12 space-y-6">
            <div className="flex flex-col items-center rounded-xl border border-gray-200 bg-white p-8 shadow-sm">
              <ScoreCircle score={result.score} />
              {result.id && (
                <Link
                  href={`/feedback/${result.id}`}
                  className="mt-4 text-sm text-brand-600 hover:underline"
                >
                  View saved feedback →
                </Link>
              )}
              {session ? (
                <Link href="/roasts" className="mt-2 text-xs text-gray-500 hover:underline">
                  Saved to My Roasts
                </Link>
              ) : (
                <p className="mt-2 text-center text-xs text-gray-500">
                  <button type="button" onClick={() => signIn('google')} className="text-brand-600 hover:underline">
                    Sign in
                  </button>{' '}
                  to keep a history of your roasts. As a guest, save the link above to come back to this feedback.
                </p>
              )}
            </div>

            <FeedbackCard
              title="Strengths"
              items={result.strengths}
              variant="strengths"
            />
            <FeedbackCard
              title="Weaknesses"
              items={result.weaknesses}
              variant="weaknesses"
            />
            <FeedbackCard
              title="Improvement Suggestions"
              items={result.improvementSuggestions}
              variant="suggestions"
            />
          </section>
        )}
      </main>
    </div>
  );
}
