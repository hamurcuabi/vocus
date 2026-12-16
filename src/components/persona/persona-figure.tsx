'use client';

import React, { useId } from 'react';
import type { CustomerPersona } from '@/lib/customer-personas';
import { getPersonaLook, type HairStyle, type PersonaLook } from '@/lib/persona-profile';

export type PersonaMood = 'happy' | 'neutral' | 'thinking' | 'angry';

/** Hair drawn behind the head (long styles only). */
function HairBack({ style, color }: { style: HairStyle; color: string }) {
  switch (style) {
    case 'long':
      return <path d="M62 84C58 40 142 40 138 84C140 112 148 138 150 168C136 176 64 176 50 168C52 138 60 112 62 84Z" fill={color} />;
    case 'wavy':
      return <path d="M60 84C54 38 146 38 140 84C152 98 142 110 150 122C158 138 144 150 132 148H68C56 150 42 138 50 122C58 110 48 98 60 84Z" fill={color} />;
    case 'bob':
      return <path d="M60 86C54 40 146 40 140 86C144 106 144 122 138 132C120 138 80 138 62 132C56 122 56 106 60 86Z" fill={color} />;
    case 'bun':
      return <circle cx="100" cy="36" r="17" fill={color} />;
    case 'ponytail':
      return <path d="M128 56C160 54 166 92 154 132C150 142 140 138 142 128C148 104 144 84 126 76Z" fill={color} />;
    default:
      return null;
  }
}

function HairFront({ style, color }: { style: HairStyle; color: string }) {
  switch (style) {
    case 'buzz':
      return <path d="M66 82C64 42 136 42 134 82C130 66 120 60 100 60C80 60 70 66 66 82Z" fill={color} opacity="0.88" />;
    case 'balding':
      return (
        <g fill={color}>
          <path d="M65 94C60 80 63 68 70 64C70 76 70 84 70 94Z" />
          <path d="M135 94C140 80 137 68 130 64C130 76 130 84 130 94Z" />
        </g>
      );
    case 'curly':
      return (
        <g fill={color}>
          <circle cx="70" cy="70" r="13" />
          <circle cx="80" cy="55" r="14" />
          <circle cx="98" cy="48" r="16" />
          <circle cx="117" cy="53" r="14" />
          <circle cx="130" cy="69" r="13" />
          <path d="M72 68C80 58 120 58 128 68L122 70C110 62 90 62 78 70Z" />
        </g>
      );
    case 'side':
      return <path d="M65 86C58 40 112 34 130 50C140 58 138 74 135 86C132 74 128 68 120 66C102 70 84 66 78 60C72 66 68 74 65 86Z" fill={color} />;
    case 'short':
      return <path d="M65 84C60 44 140 44 135 84C132 72 128 66 122 63C108 60 92 60 78 63C72 66 68 72 65 84Z" fill={color} />;
    default:
      // long, wavy, bob, bun, ponytail share a parted fringe
      return <path d="M65 92C58 44 142 44 135 92C132 76 122 66 106 58C96 70 80 74 70 78C68 82 66 86 65 92Z" fill={color} />;
  }
}

function Body({ look, clip }: { look: PersonaLook; clip: string }) {
  const { outfit, outfitColor: c, accent: a, skin } = look;
  const base = 'M30 246C30 186 52 164 82 158C90 170 110 170 118 158C148 164 170 186 170 246Z';
  const open = outfit === 'blazer' || outfit === 'cardigan' || outfit === 'jacket';
  return (
    <g>
      <path d={base} fill={outfit === 'apron' || outfit === 'overall' ? a : c} />
      <g clipPath={`url(#${clip})`}>
        {open && (
          <>
            <path d="M82 156L100 246L118 156Z" fill={a} />
            <path d="M80 156L100 240L92 246H76L66 178Z" fill={c} />
            <path d="M120 156L100 240L108 246H124L134 178Z" fill={c} />
            {outfit === 'blazer' && <path d="M80 158L70 182L84 186L98 226M120 158L130 182L116 186L102 226" fill="none" stroke="#000" strokeOpacity="0.28" strokeWidth="2" />}
            {outfit === 'cardigan' && [196, 214, 232].map((y) => <circle key={y} cx="91" cy={y} r="2.4" fill={a} />)}
            {outfit === 'jacket' && <path d="M82 158L99 238M118 158L101 238" stroke={a} strokeWidth="1.6" strokeDasharray="3 3" fill="none" opacity="0.7" />}
          </>
        )}
        {outfit === 'shirt' && (
          <>
            <path d="M80 156L100 182L88 190L74 164ZM120 156L100 182L112 190L126 164Z" fill={a} />
            <path d="M100 182V246" stroke={a} strokeOpacity="0.6" strokeWidth="2" />
          </>
        )}
        {outfit === 'hoodie' && (
          <>
            <path d="M70 160C76 186 124 186 130 160C138 166 134 190 100 194C66 190 62 166 70 160Z" fill="#000" opacity="0.18" />
            <path d="M90 188V210M110 188V206" stroke={a} strokeWidth="3" strokeLinecap="round" />
          </>
        )}
        {outfit === 'tshirt' && <path d="M84 206H116M90 216H110" stroke={a} strokeWidth="5" strokeLinecap="round" />}
        {outfit === 'apron' && (
          <>
            <path d="M78 186H122L130 246H70Z" fill={c} />
            <path d="M80 188L76 158M120 188L124 158" stroke={c} strokeWidth="6" />
            <rect x="88" y="212" width="24" height="16" rx="3" fill="#000" opacity="0.18" />
          </>
        )}
        {outfit === 'overall' && (
          <>
            <path d="M76 192H124V246H76Z" fill={c} />
            <path d="M80 194L72 160M120 194L128 160" stroke={c} strokeWidth="9" />
            <circle cx="82" cy="198" r="3" fill="#fde68a" />
            <circle cx="118" cy="198" r="3" fill="#fde68a" />
          </>
        )}
        <path d="M52 246C50 222 52 206 58 196M148 246C150 222 148 206 142 196" stroke="#000" strokeOpacity="0.2" strokeWidth="2" fill="none" />
      </g>
      {/* Neck */}
      <path d="M87 124H113V156C113 168 87 168 87 156Z" fill={skin} />
      <path d="M87 134C94 144 106 144 113 134V142C106 152 94 152 87 142Z" fill="#000" opacity="0.12" />
    </g>
  );
}

function Face({ look, mood }: { look: PersonaLook; mood: PersonaMood }) {
  const ink = '#2a211d';
  const brow = { happy: ['M77 79Q84 74 91 78', 'M109 78Q116 74 123 79'], neutral: ['M77 80Q84 77 91 80', 'M109 80Q116 77 123 80'], thinking: ['M77 81Q84 79 91 81', 'M109 76Q116 71 123 76'], angry: ['M77 76L92 82', 'M123 76L108 82'] }[mood];
  const mouth = { happy: 'M87 112Q100 126 113 112Z', neutral: 'M90 115Q100 118 110 115', thinking: 'M93 116Q100 113 108 115', angry: 'M89 119Q100 110 111 119' }[mood];
  return (
    <g>
      {look.beard === 'full' && <path d="M66 98C68 136 86 142 100 142C114 142 132 136 134 98C128 106 118 106 112 105C104 102 96 102 88 105C82 106 72 106 66 98Z" fill={look.hairColor} />}
      {look.beard === 'stubble' && <path d="M67 102C70 132 86 139 100 139C114 139 130 132 133 102C126 108 118 107 112 106C104 103 96 103 88 106C82 107 74 108 67 102Z" fill={look.hairColor} opacity="0.22" />}

      <g className="persona-eyes" fill={ink}>
        <ellipse cx="84" cy="91" rx="3.6" ry="4.6" />
        <ellipse cx="116" cy="91" rx="3.6" ry="4.6" />
        <circle cx="85.3" cy="89.4" r="1.2" fill="#fff" />
        <circle cx="117.3" cy="89.4" r="1.2" fill="#fff" />
      </g>
      <g stroke={look.hairColor} strokeWidth="3" strokeLinecap="round" fill="none">
        <path d={brow[0]} />
        <path d={brow[1]} />
      </g>
      <path d="M100 92C98 98 96 102 98 104H102" stroke="#000" strokeOpacity="0.25" strokeWidth="2" strokeLinecap="round" fill="none" />
      <g fill="#ef4444" opacity={mood === 'happy' ? 0.2 : 0.1}>
        <circle cx="77" cy="104" r="6" />
        <circle cx="123" cy="104" r="6" />
      </g>
      {look.wrinkles && (
        <g stroke="#000" strokeOpacity="0.16" strokeWidth="1.6" strokeLinecap="round" fill="none">
          <path d="M72 94L68 96M128 94L132 96M86 106Q83 111 85 116M114 106Q117 111 115 116" />
          <path d="M90 69Q100 67 110 69" />
        </g>
      )}
      {look.beard === 'full' && <ellipse cx="100" cy="116" rx="14" ry="7" fill={look.skin} />}
      <path d={mouth} fill={mood === 'happy' ? '#fff' : 'none'} stroke={mood === 'happy' ? '#9f3a3a' : '#8a3b34'} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      {look.beard === 'mustache' && <path d="M84 111C88 104 96 104 100 107C104 104 112 104 116 111C110 112 104 111 100 110C96 111 90 112 84 111Z" fill={look.hairColor} />}
      {look.glasses && (
        <g fill="#fff" fillOpacity="0.16" stroke="#1f2937" strokeWidth="2.4">
          <rect x="72" y="82" width="23" height="19" rx="8" />
          <rect x="105" y="82" width="23" height="19" rx="8" />
          <path d="M95 90Q100 87 105 90" fill="none" />
        </g>
      )}
    </g>
  );
}

/**
 * Waist-up 2D character for a persona, drawn in SVG from its look. Colors are fixed on purpose:
 * a person should look the same in light and dark theme.
 */
export function PersonaFigure({
  persona,
  mood = 'neutral',
  crop = 'bust',
  animated = false,
  className = '',
}: {
  persona: CustomerPersona;
  mood?: PersonaMood;
  /** `face` zooms in for small avatars. */
  crop?: 'bust' | 'face';
  animated?: boolean;
  className?: string;
}) {
  const look = getPersonaLook(persona);
  const clip = `pf-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg
      viewBox={crop === 'face' ? '42 22 116 116' : '0 0 200 240'}
      role="img"
      aria-label={persona.name}
      className={`block ${animated ? 'persona-animated' : ''} ${className}`}
      style={{ background: look.background }}
    >
      <defs>
        <clipPath id={clip}>
          <path d="M30 246C30 186 52 164 82 158C90 170 110 170 118 158C148 164 170 186 170 246Z" />
        </clipPath>
      </defs>
      <circle cx="100" cy="112" r="86" fill="#fff" opacity="0.35" />
      <g className="persona-body">
        <g className="persona-head">
          <HairBack style={look.hair} color={look.hairColor} />
        </g>
        <Body look={look} clip={clip} />
        <g className="persona-head">
          <ellipse cx="65" cy="95" rx="6" ry="9" fill={look.skin} />
          <ellipse cx="135" cy="95" rx="6" ry="9" fill={look.skin} />
          <path d="M66 82C66 46 134 46 134 82V98C134 126 116 139 100 139C84 139 66 126 66 98Z" fill={look.skin} />
          <Face look={look} mood={mood} />
          <HairFront style={look.hair} color={look.hairColor} />
          {look.earrings && (
            <g fill="#fbbf24">
              <circle cx="64" cy="107" r="3" />
              <circle cx="136" cy="107" r="3" />
            </g>
          )}
          {look.headphones && (
            <g>
              <path d="M62 90C58 30 142 30 138 90" fill="none" stroke="#1f2937" strokeWidth="6" />
              <rect x="54" y="82" width="13" height="26" rx="6" fill="#1f2937" />
              <rect x="133" y="82" width="13" height="26" rx="6" fill="#1f2937" />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}
