import React, { useId } from 'react';
import { t } from '@/lib/i18n';

export function LogoAlt({ className }: { className?: string }) {
  // Unique gradient ids per instance: with fixed ids, a hidden copy of the logo (e.g. the top bar
  // logo on mobile) owns the definitions and every other copy renders without its gradients.
  const uid = useId().replace(/:/g, '');
  const mainGrad = `vocus-main-grad-${uid}`;
  const sparkle = `vocus-ai-sparkle-${uid}`;
  const glow = `vocus-glow-${uid}`;
  return (
    <svg
      width="210"
      height="50"
      viewBox="0 0 240 60"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      <defs>
        {/* Modern Crisp Steel to Emerald brand gradient */}
        <linearGradient id={mainGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="60%" stopColor="#06B6D4" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>

        {/* Crisp Pulse Sparkle Gradient */}
        <linearGradient id={sparkle} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34D399" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>

        {/* Soundwave subtle glow filter */}
        <filter id={glow} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#10B981" floodOpacity="0.3" />
        </filter>
      </defs>

      {/* Speech Bubble + Customer Voice Soundwave Mark */}
      <g transform="translate(8, 6)">
        {/* Background bubble fill */}
        <path
          d="M6 14C6 7.37258 11.3726 2 18 2H34C40.6274 2 46 7.37258 46 14V26C46 32.6274 40.6274 38 34 38H24L14 45V37.2435C9.28821 35.3995 6 31.0822 6 26V14Z"
          fill={`url(#${mainGrad})`}
          opacity="0.18"
        />
        {/* Bubble stroke */}
        <path
          d="M6 14C6 7.37258 11.3726 2 18 2H34C40.6274 2 46 7.37258 46 14V26C46 32.6274 40.6274 38 34 38H24L14 45V37.2435C9.28821 35.3995 6 31.0822 6 26V14Z"
          stroke={`url(#${mainGrad})`}
          strokeWidth="2.5"
          strokeLinejoin="round"
          fill="none"
          filter={`url(#${glow})`}
        />

        {/* Voice of Customer Audio Spectrum Bars */}
        <rect x="15" y="16" width="3" height="8" rx="1.5" fill={`url(#${mainGrad})`} />
        <rect x="21" y="11" width="3" height="18" rx="1.5" fill={`url(#${mainGrad})`} />
        <rect x="27" y="7"  width="3" height="26" rx="1.5" fill={`url(#${mainGrad})`} />
        <rect x="33" y="14" width="3" height="12" rx="1.5" fill={`url(#${mainGrad})`} />

        {/* AI Insight Sparkle */}
        <path
          d="M44 0C44 2.5 45.5 4 48 4C45.5 4 44 5.5 44 8C44 5.5 42.5 4 40 4C42.5 4 44 2.5 44 0Z"
          fill={`url(#${sparkle})`}
        />
      </g>

      {/* Brand Name Typography */}
      <text
        x="68"
        y="36"
        fontFamily="system-ui, -apple-system, sans-serif"
        fontWeight="900"
        fontSize="27"
        style={{ fill: 'var(--color-white, #FFFFFF)' }}
        letterSpacing="-0.6"
      >
        Vo<tspan fill={`url(#${mainGrad})`}>Cus</tspan>
      </text>

      {/* Subtitle Telemetry Intelligence Tag */}
      <text
        x="70"
        y="48"
        fontFamily="system-ui, -apple-system, sans-serif"
        fontWeight="700"
        fontSize="8"
        fill="#94A3B8"
        letterSpacing="2"
      >
        {t('MÜŞTERİNİN SESİ')}
      </text>
    </svg>
  );
}
