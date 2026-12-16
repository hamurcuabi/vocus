import React from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-md text-slate-100 shadow-xl shadow-black/20 transition-all duration-200",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("flex flex-col space-y-1.5 p-6", className)}>{children}</div>;
}

export function CardTitle({ className, children }: { className?: string; children: React.ReactNode }) {
  return <h3 className={cn("font-semibold leading-none tracking-tight text-base sm:text-lg text-slate-100", className)}>{children}</h3>;
}

export function CardDescription({ className, children }: { className?: string; children: React.ReactNode }) {
  return <p className={cn("text-xs sm:text-sm text-slate-400 leading-relaxed", className)}>{children}</p>;
}

export function CardContent({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("p-6 pt-0", className)}>{children}</div>;
}

export function Badge({
  className,
  variant = 'default',
  children
}: {
  className?: string;
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'warning' | 'success' | 'purple' | 'cyan';
  children: React.ReactNode;
}) {
  const variantStyles = {
    default: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
    secondary: 'bg-slate-800/80 text-slate-300 border border-slate-700/60',
    destructive: 'bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold',
    warning: 'bg-amber-500/15 text-amber-300 border border-amber-500/30',
    success: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30',
    purple: 'bg-teal-500/15 text-teal-300 border border-teal-500/30',
    cyan: 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30',
    outline: 'border border-slate-800 text-slate-400 bg-slate-900/40'
  };

  return (
    <div className={cn("inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-medium tracking-wide transition-colors", variantStyles[variant], className)}>
      {children}
    </div>
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost' | 'destructive' | 'gradient';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export function Button({
  className,
  variant = 'default',
  size = 'default',
  type = 'button',
  disabled,
  onClick,
  children,
  ...props
}: ButtonProps) {
  const variantStyles = {
    default: 'bg-slate-100 text-slate-900 hover:bg-white shadow-sm font-semibold active:scale-[0.98]',
    gradient: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow-lg shadow-emerald-500/20 active:scale-[0.98]',
    outline: 'border border-slate-800 bg-slate-900/80 hover:bg-slate-800/90 text-slate-200 active:scale-[0.98]',
    ghost: 'hover:bg-slate-800/60 text-slate-300 hover:text-white',
    destructive: 'bg-rose-600 text-white hover:bg-rose-500 shadow-lg shadow-rose-600/20'
  };

  const sizeStyles = {
    default: 'h-9 px-4 py-2 text-sm',
    sm: 'h-8 rounded-lg px-3 text-xs',
    lg: 'h-11 rounded-xl px-6 text-sm font-semibold',
    icon: 'h-9 w-9 p-0'
  };

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-xl font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
        variantStyles[variant],
        sizeStyles[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
