import React from 'react'

export default function LogoMark({ className = 'size-7' }) {
  const uid = React.useId().replace(/:/g, '')
  const bgId = `hd-bg-${uid}`
  const glowId = `hd-glow-${uid}`
  const sigId = `hd-sig-${uid}`
  const borderId = `hd-bdr-${uid}`

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role="img"
      aria-label="hookdock"
    >
      <defs>
        <linearGradient id={bgId} x1="8" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B1220" />
          <stop offset="52%" stopColor="#142347" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <radialGradient id={glowId} cx="76%" cy="20%" r="60%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.34" />
          <stop offset="55%" stopColor="#2563EB" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={sigId} x1="46" y1="18" x2="35" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#60A5FA" />
        </linearGradient>
        <linearGradient id={borderId} x1="0" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${bgId})`} />
      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#${glowId})`} />
      <rect x="2.5" y="2.5" width="59" height="59" rx="14.5" stroke={`url(#${borderId})`} strokeWidth="1" />

      <path d="M44.5 19.5 L35.6 30.8" stroke={`url(#${sigId})`} strokeWidth="3.8" strokeLinecap="round" />
      <circle cx="44.5" cy="19.5" r="4.8" fill="#38BDF8" />
      <circle cx="44.5" cy="19.5" r="2" fill="#E0F2FE" fillOpacity="0.85" />
      <path
        d="M18 15.5 V37.2 C18 45.2 24.1 49.5 32 49.5 C39.9 49.5 46 45.2 46 37.2 V34.8"
        stroke="#F8FAFC"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="35.2" r="7.2" fill="#34D399" fillOpacity="0.20" />
      <circle cx="32" cy="35.2" r="4.4" fill="#34D399" />
    </svg>
  )
}
