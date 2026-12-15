import React from 'react';
import Link from 'next/link';
import Header from '../components/Header';

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
          Get Your Resume{' '}
          <span className="text-brand-600">Roasted</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-gray-600">
          Upload your resume, paste a job description, and get honest feedback on how well you
          match the role. Then practise with an AI mock interview based on your own projects.
        </p>
        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <Link
            href="/upload"
            className="rounded-xl bg-brand-600 px-8 py-3 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
          >
            Roast My Resume
          </Link>
          <Link
            href="/interview"
            className="rounded-xl border border-brand-600 bg-white px-8 py-3 text-sm font-semibold text-brand-600 shadow-sm hover:bg-brand-50"
          >
            Start a Mock Interview
          </Link>
        </div>
        <div className="mt-16 grid gap-6 text-left sm:grid-cols-3">
          {[
            { step: '1', title: 'Upload PDF', desc: 'Drop your resume as a PDF file.' },
            { step: '2', title: 'Paste Job Description', desc: 'Add the role you are targeting.' },
            { step: '3', title: 'Get Feedback', desc: 'Receive a score, strengths, weaknesses, and tips.' },
          ].map(({ step, title, desc }) => (
            <div key={step} className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-600">
                {step}
              </span>
              <h3 className="mt-3 font-semibold text-gray-900">{title}</h3>
              <p className="mt-1 text-sm text-gray-600">{desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
