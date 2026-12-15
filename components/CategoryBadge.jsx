import React from 'react';

const STYLES = {
  project: 'bg-purple-50 text-purple-700 border-purple-200',
  technical: 'bg-blue-50 text-blue-700 border-blue-200',
  behavioral: 'bg-amber-50 text-amber-700 border-amber-200',
};

const CategoryBadge = ({ category, followUp = false }) => (
  <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${STYLES[category] || STYLES.technical}`}>
    {followUp ? 'Follow-up' : category ? category[0].toUpperCase() + category.slice(1) : 'Question'}
  </span>
);

export default CategoryBadge;
