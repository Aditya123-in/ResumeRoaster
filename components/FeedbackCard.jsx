import React from 'react';

const VARIANTS = {
  strengths: {
    title: 'Strengths',
    icon: '✓',
    headerClass: 'bg-green-50 text-green-800 border-green-200',
    bulletClass: 'text-green-600',
  },
  weaknesses: {
    title: 'Weaknesses',
    icon: '✗',
    headerClass: 'bg-red-50 text-red-800 border-red-200',
    bulletClass: 'text-red-500',
  },
  suggestions: {
    title: 'Improvement Suggestions',
    icon: '→',
    headerClass: 'bg-blue-50 text-blue-800 border-blue-200',
    bulletClass: 'text-blue-500',
  },
};

const FeedbackCard = ({ title, items = [], variant = 'suggestions' }) => {
  const config = VARIANTS[variant] || VARIANTS.suggestions;

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className={`border-b px-4 py-3 ${config.headerClass}`}>
        <h3 className="font-semibold">{title || config.title}</h3>
      </div>
      <ul className="divide-y divide-gray-100 px-4 py-2">
        {items.length === 0 ? (
          <li className="py-3 text-sm text-gray-500">No items to display.</li>
        ) : (
          items.map((item, index) => (
            <li key={index} className="flex gap-2 py-3 text-sm text-gray-700">
              <span className={`mt-0.5 shrink-0 font-bold ${config.bulletClass}`}>
                {config.icon}
              </span>
              <span>{item}</span>
            </li>
          ))
        )}
      </ul>
    </div>
  );
};

export default FeedbackCard;
