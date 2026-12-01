/** Cute flat fish snack for Blåhaj. Faces right (toward the shark's mouth when it is on the right). */
export default function FishIcon({ className = 'h-6 w-8', body = '#F4A29E', fin = '#E8857F', flip = false }) {
  return (
    <svg
      viewBox="0 0 40 26"
      className={className}
      aria-hidden="true"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path d="M8 13 L0 4 Q-1 13 0 22 Z" fill={fin} />
      <ellipse cx="21" cy="13" rx="15" ry="10" fill={body} />
      <path d="M17 4 Q22 -1 27 4 Z" fill={fin} />
      <path d="M14 8 Q11 13 14 18" stroke="#fff" strokeWidth="1.6" fill="none" opacity="0.7" strokeLinecap="round" />
      <circle cx="29" cy="11" r="2.6" fill="#2B3A4A" />
      <circle cx="29.8" cy="10.2" r="0.9" fill="#fff" />
      <path d="M33.5 15 Q35 16 33.5 17" stroke="#2B3A4A" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}
