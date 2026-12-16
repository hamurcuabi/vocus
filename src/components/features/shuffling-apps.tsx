'use client';

import React, { useEffect, useRef, useState } from 'react';

const SIZE = 64;
const GAP = 16;
const SWAP_MS = 850;
const MOVE_MS = 640;

/** Loading animation: the chosen apps keep trading places, as if being compared one by one. */
export function ShufflingApps({ apps }: { apps: { key: string; name: string; icon?: string }[] }) {
  const count = apps.length;
  // slots[i] = where app i stands
  const [slots, setSlots] = useState(() => apps.map((_, i) => i));
  const icons = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    if (count < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      const a = Math.floor(Math.random() * count);
      let b = Math.floor(Math.random() * (count - 1));
      if (b >= a) b++;
      setSlots((prev) => prev.map((slot, i) => (i === a ? prev[b] : i === b ? prev[a] : slot)));
      // One app passes over, the other under.
      const hop = (i: number, middle: string) =>
        icons.current[i]?.animate([{ transform: 'none' }, { transform: middle }, { transform: 'none' }], { duration: MOVE_MS, easing: 'ease-in-out' });
      hop(a, 'translateY(-20px) scale(1.08)');
      hop(b, 'translateY(16px) scale(0.92)');
    }, SWAP_MS);
    return () => clearInterval(id);
  }, [count]);

  return (
    <div className="relative mx-auto" style={{ width: count * SIZE + (count - 1) * GAP, height: SIZE + 48, maxWidth: '100%' }} aria-hidden="true">
      {apps.map((app, i) => (
        <span
          key={app.key}
          className="absolute left-0 top-6 transition-transform ease-in-out"
          style={{ transform: `translateX(${slots[i] * (SIZE + GAP)}px)`, transitionDuration: `${MOVE_MS}ms` }}
        >
          <span
            ref={(el) => {
              icons.current[i] = el;
            }}
            className="block rounded-2xl overflow-hidden shadow-lg"
            style={{ width: SIZE, height: SIZE }}
          >
              {app.icon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={app.icon} alt="" referrerPolicy="no-referrer" className="w-full h-full" />
              ) : (
                <span className="w-full h-full flex items-center justify-center bg-slate-800 text-lg font-semibold text-slate-300">{app.name.charAt(0)}</span>
              )}
          </span>
        </span>
      ))}
    </div>
  );
}
