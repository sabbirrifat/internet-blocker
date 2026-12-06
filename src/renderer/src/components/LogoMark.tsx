import { useId } from 'react'

/** The app mark: a shield with a struck-through globe on the brand gradient. */
export function LogoMark({ className }: { className?: string }): React.JSX.Element {
  const id = useId()
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b6cff" />
          <stop offset="1" stopColor="#2f7bf6" />
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="17" fill={`url(#${id}-bg)`} />
      <rect x="2" y="2" width="60" height="30" rx="17" fill={`url(#${id}-shine)`} />
      <path
        d="M32 12.5 47.5 18.3v12.4c0 9.9-6.6 17.4-15.5 20.8-8.9-3.4-15.5-10.9-15.5-20.8V18.3Z"
        fill="#ffffff"
        fillOpacity="0.16"
        stroke="#ffffff"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="31.5" r="8.2" fill="none" stroke="#ffffff" strokeWidth="2.2" />
      <ellipse cx="32" cy="31.5" rx="3.6" ry="8.2" fill="none" stroke="#ffffff" strokeWidth="1.8" />
      <path d="M23.8 31.5h16.4" stroke="#ffffff" strokeWidth="1.8" />
      <path d="M22.5 22 41.5 41" stroke="#ff8fa3" strokeWidth="3.4" strokeLinecap="round" />
    </svg>
  )
}
