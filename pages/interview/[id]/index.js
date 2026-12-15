import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import Header from '../../../components/Header';
import Spinner from '../../../components/Spinner';
import CategoryBadge from '../../../components/CategoryBadge';

const MAX_CHARS = 4000;

function Bubble({ from, children }) {
  const isYou = from === 'you';
  return (
    <div className={`flex ${isYou ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm ${isYou ? 'bg-brand-600 text-white' : 'border border-gray-200 bg-white text-gray-800'}`}>
        <p className={`mb-1 text-xs font-semibold ${isYou ? 'text-brand-100' : 'text-gray-500'}`}>{isYou ? 'You' : 'Interviewer'}</p>
        <div className="whitespace-pre-wrap">{children}</div>
      </div>
    </div>
  );
}

export default function InterviewRoom() {
  const router = useRouter();
  const { id } = router.query;
  const [state, setState] = useState(null);
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(null); // null | 'answer' | 'finish'
  const [error, setError] = useState(null);
  const endRef = useRef(null);

  // Load the interview (also restores it after a page reload).
  useEffect(() => {
    if (!id) return;
    fetch(`/api/interview/${id}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Could not load interview');
        if (data.status === 'completed') router.replace(`/interview/${id}/report`);
        else setState(data);
      })
      .catch((e) => setError(e.message));
  }, [id, router]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state, busy]);

  const submit = useCallback(async () => {
    const text = answer.trim();
    if (!text || busy) return;
    setBusy('answer');
    setError(null);
    try {
      const r = await fetch(`/api/interview/${id}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answer: text }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Could not submit answer');
      setAnswer('');
      if (data.completed) return router.push(`/interview/${id}/report`);
      setState(data.state);
    } catch (e) {
      setError(e.message); // the answer stays in the box so nothing is lost
    } finally {
      setBusy(null);
    }
  }, [answer, busy, id, router]);

  const finishEarly = async () => {
    if (!window.confirm('End the interview now? Only the questions you answered will be scored.')) return;
    setBusy('finish');
    setError(null);
    try {
      const r = await fetch(`/api/interview/${id}/finish`, { method: 'POST' });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || 'Could not finish');
      router.push(`/interview/${id}/report`);
    } catch (e) {
      setError(e.message);
      setBusy(null);
    }
  };

  const pct = state ? Math.round(((state.progress.question - 1) / state.progress.total) * 100) : 0;

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {!state && !error && <div className="flex justify-center py-20 text-gray-500"><Spinner className="h-8 w-8" /></div>}
        {!state && error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center text-red-700">
            {error} <Link href="/interview" className="ml-2 text-brand-600 hover:underline">Start a new interview</Link>
          </div>
        )}

        {state && (
          <>
            <div className="mb-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">Mock Interview</h1>
                  <p className="text-sm text-gray-500">{state.role} · {state.settings.difficulty} level</p>
                </div>
                <button
                  type="button"
                  onClick={finishEarly}
                  disabled={!!busy}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                >
                  End interview
                </button>
              </div>
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs text-gray-500">
                  <span>Question {state.progress.question} of {state.progress.total}</span>
                  <span>{pct}% done</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                  <div className="h-full rounded-full bg-brand-600 transition-all duration-500" style={{ width: `${pct}%` }} />
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {state.transcript.map((t, i) => (
                <React.Fragment key={i}>
                  <Bubble from="interviewer">
                    <div className="mb-2"><CategoryBadge category={t.category} followUp={t.kind === 'follow_up'} /></div>
                    {t.question}
                  </Bubble>
                  <Bubble from="you">{t.answer}</Bubble>
                </React.Fragment>
              ))}

              {state.currentQuestion && busy !== 'answer' && (
                <Bubble from="interviewer">
                  <div className="mb-2"><CategoryBadge category={state.currentQuestion.category} followUp={state.currentQuestion.kind === 'follow_up'} /></div>
                  {state.currentQuestion.question}
                </Bubble>
              )}

              {busy === 'answer' && (
                <>
                  <Bubble from="interviewer">
                    <div className="mb-2"><CategoryBadge category={state.currentQuestion.category} followUp={state.currentQuestion.kind === 'follow_up'} /></div>
                    {state.currentQuestion.question}
                  </Bubble>
                  <Bubble from="you">{answer}</Bubble>
                  <div className="flex items-center gap-2 text-sm text-gray-500"><Spinner className="h-4 w-4" /> Interviewer is thinking...</div>
                </>
              )}
              <div ref={endRef} />
            </div>

            {error && <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

            <div className="sticky bottom-0 mt-6 bg-gray-50 pb-6 pt-2">
              <textarea
                rows={5}
                value={answer}
                maxLength={MAX_CHARS}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); } }}
                disabled={!!busy}
                placeholder="Type your answer as you would say it in the interview..."
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-gray-100"
              />
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-gray-500">{answer.length} / {MAX_CHARS} · Ctrl+Enter to send</span>
                <button
                  type="button"
                  onClick={submit}
                  disabled={!!busy || !answer.trim()}
                  className="flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy === 'finish' ? (<><Spinner className="h-4 w-4" /> Writing your report...</>) : 'Submit answer'}
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
