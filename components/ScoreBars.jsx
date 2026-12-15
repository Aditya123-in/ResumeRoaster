import React from 'react';

/** Small bar chart of scores (0-100), oldest first. Bars use pixel heights so they render inside any flex layout. */
const ScoreBars = ({ title, items }) => {
  const MAX_PX = 96;
  return (
    <div className="mt-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-gray-700">{title}</p>
      <div className="mt-4 flex items-end gap-2" style={{ height: MAX_PX + 24 }}>
        {items.map((item) => (
          <div key={item.id} className="flex flex-1 flex-col items-center justify-end gap-1" title={item.label}>
            <span className="text-xs text-gray-600">{item.score}</span>
            <div
              className="w-full max-w-[40px] rounded-t bg-brand-500"
              style={{ height: Math.max(4, Math.round((item.score / 100) * MAX_PX)) }}
            />
          </div>
        ))}
      </div>
    </div>
  );
};

export default ScoreBars;
