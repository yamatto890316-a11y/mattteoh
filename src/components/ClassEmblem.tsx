import { PowerClass } from '../game/types';

interface ClassEmblemProps {
  powerClass: PowerClass;
  className?: string;
}

export function ClassEmblem({ powerClass, className = 'w-8 h-8' }: ClassEmblemProps) {
  if (powerClass === 'lightning') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <path
          d="M21 3L8 20h9l-2 13 13-17h-9l2-13z"
          stroke="#38bdf8"
          strokeWidth="2.2"
          strokeLinejoin="round"
          fill="rgba(56, 189, 248, 0.16)"
        />
        <path d="M19.5 8.5L13 18h6.5l-1.5 9.5" stroke="#facc15" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  if (powerClass === 'solar') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <circle
          cx="18"
          cy="18"
          r="7.5"
          stroke="#fb923c"
          strokeWidth="2.2"
          fill="rgba(251, 146, 60, 0.2)"
        />
        <circle cx="18" cy="18" r="3.2" fill="#fde047" />
        <path
          d="M18 3v5M18 28v5M3 18h5M28 18h5M7.4 7.4l3.5 3.5M25.1 25.1l3.5 3.5M28.6 7.4l-3.5 3.5M10.9 25.1l-3.5 3.5"
          stroke="#fb923c"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      <circle
        cx="18"
        cy="18"
        r="12"
        stroke="#a78bfa"
        strokeWidth="1.8"
        strokeDasharray="4 3"
      />
      <circle
        cx="18"
        cy="18"
        r="7"
        fill="#090616"
        stroke="#e879f9"
        strokeWidth="2.4"
      />
      <path
        d="M8 22c3.5 3.5 16.5 3.5 20-4"
        stroke="#e879f9"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
