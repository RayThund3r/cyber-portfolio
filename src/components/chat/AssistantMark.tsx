// The assistant's identity mark: a small processor chip with a prompt cursor. It reads as "technical, capable, on your side"
// (a repair shop and design studio), where the old smiley and sparkle read as a toy. One component so the launcher,
// header, message avatars and voice screen always match.
'use client';

interface Props { size?: number; className?: string; strokeWidth?: number }

export default function AssistantMark({ size = 16, className = '', strokeWidth = 1.7 }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <rect x="5.5" y="5.5" width="13" height="13" rx="3" />
      <path d="M9.5 2.5v3M14.5 2.5v3M9.5 18.5v3M14.5 18.5v3M2.5 9.5h3M2.5 14.5h3M18.5 9.5h3M18.5 14.5h3" />
      <path d="M9.4 10.4l2.4 1.6-2.4 1.6" />
      <path d="M13.2 13.8h2" />
    </svg>
  );
}
