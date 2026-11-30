import React from 'react';

export const WearlyStarMark: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 2.5C12.8 7.6 16.4 11.2 21.5 12C16.4 12.8 12.8 16.4 12 21.5C11.2 16.4 7.6 12.8 2.5 12C7.6 11.2 11.2 7.6 12 2.5Z" />
    <circle cx="18.5" cy="5.5" r="1.25" fill="currentColor" stroke="none" />
  </svg>
);

export const WearlyAvatarBadge: React.FC = () => (
  <div className="w-8 h-8 rounded-full bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
    <WearlyStarMark className="w-4 h-4" />
  </div>
);
