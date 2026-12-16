import React from 'react';

/** App icon from the stores when it is a URL, otherwise the emoji/initial stored on the project. */
export function ProjectAvatar({ icon, name, size = 'md' }: { icon?: string; name: string; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'w-6 h-6 rounded-md text-sm' : 'w-8 h-8 rounded-lg text-base';
  const isUrl = !!icon && (icon.startsWith('http') || icon.startsWith('data:'));
  return (
    <span className={`${box} shrink-0 overflow-hidden flex items-center justify-center bg-slate-800 border border-slate-700/60`}>
      {isUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={icon} alt="" className="w-full h-full object-cover" />
      ) : (
        <span>{icon || name.charAt(0).toUpperCase()}</span>
      )}
    </span>
  );
}
