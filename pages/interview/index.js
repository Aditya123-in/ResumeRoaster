import React, { useState } from 'react';
import { useRouter } from 'next/router';
import Header from '../../components/Header';
import UploadDropzone from '../../components/UploadDropzone';
import Spinner from '../../components/Spinner';

const COUNTS = [
  { value: 3, label: '3 questions', hint: '~10 min' },
  { value: 5, label: '5 questions', hint: '~20 min' },
  { value: 7, label: '7 questions', hint: '~30 min' },
];
const LEVELS = [
  { value: 'entry', label: 'Entry level' },
  { value: 'intermediate', label: 'Intermediate' },
  { value: 'senior', label: 'Senior' },
];

export default function InterviewSetup() {
  const router = useRouter();
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [jobDescription, setJobDescription] = useState('');
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState('entry');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!file) return setError('Please upload your resume PDF');
    if (jobDescription.trim().length < 20) return setError('Job description must be at least 20 characters');

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('resume', file);
      formData.append('jobDescription', jobDescription.trim());
      formData.append('questionCount', String(questionCount));
      formData.append('difficulty', difficulty);

      const res = await fetch('/api/interview/start', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start the interview');
      router.push(`/interview/${data.id}`);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900">AI Mock Interview</h1>
          <p className="mt-2 text-gray-600">
            Questions are based on your resume and the job. Answer each one; the interviewer may ask a
            follow-up. You get a scored report at the end.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">Resume (PDF)</label>
            <UploadDropzone
              file={file}
              onFileSelect={(f, err) => { setFile(err ? null : f); setFileError(err); }}
              disabled={loading}
            />
            {fileError && <p className="mt-2 text-sm text-red-600">{fileError}</p>}
          </div>

          <div>
            <label htmlFor="jd" className="mb-2 block text-sm font-medium text-gray-700">Job Description</label>
            <textarea
              id="jd"
              rows={7}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              disabled={loading}
              placeholder="Paste the job description you are preparing for..."
              className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-gray-100"
            />
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <fieldset>
              <legend className="mb-2 block text-sm font-medium text-gray-700">Length</legend>
              <div className="flex gap-2">
                {COUNTS.map((c) => (
                  <button
                    type="button"
                    key={c.value}
                    onClick={() => setQuestionCount(c.value)}
                    disabled={loading}
                    className={`flex-1 rounded-lg border px-3 py-2 text-sm ${questionCount === c.value ? 'border-brand-600 bg-brand-50 font-semibold text-brand-700' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}`}
                  >
                    {c.label}
                    <span className="block text-xs font-normal text-gray-500">{c.hint}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-2 block text-sm font-medium text-gray-700">Difficulty</legend>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                disabled={loading}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
              >
                {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </fieldset>
          </div>

          {error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (<><Spinner /> Preparing your questions...</>) : 'Start Interview'}
          </button>
        </form>
      </main>
    </div>
  );
}
