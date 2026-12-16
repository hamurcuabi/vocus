import type { Metadata } from "next";
import { Suspense } from "react";
import Script from "next/script";
import "./globals.css";
import { AppFrame } from "@/components/shell/app-frame";
import { AppGate } from "@/components/shell/app-gate";
import { ToastProvider } from "@/components/toast-provider";
import { t } from '@/lib/i18n';

export const metadata: Metadata = {
  title: "VoCus",
  get description() { return t('App Store and Google Play reviews, turned into product decisions.'); },
};

// Runs before first paint so the language is known and the saved theme is applied without a flash of the dark theme.
// Also prints in the light theme: dark text on white paper, whatever the screen theme is.
const themeInitScript = `(function(){var r=document.documentElement;try{var l=localStorage.getItem('vocus-lang')||navigator.language;r.lang=/^tr/i.test(l)?'tr':'en';}catch(e){}var m=matchMedia('(prefers-color-scheme: light)');function theme(){var c=null;try{c=localStorage.getItem('vocus-theme');}catch(e){}var light=c==='light'||(c!=='dark'&&m.matches);r.classList.toggle('light',light);r.classList.toggle('dark',!light);}theme();m.addEventListener('change',theme);var wasDark=false;addEventListener('beforeprint',function(){wasDark=!r.classList.contains('light');r.classList.add('light');r.classList.remove('dark');});addEventListener('afterprint',function(){if(wasDark){r.classList.remove('light');r.classList.add('dark');}});})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" suppressHydrationWarning className="dark h-full antialiased selection:bg-emerald-500/30 selection:text-emerald-300">
      <head>
        <Script id="theme-init" strategy="beforeInteractive">{themeInitScript}</Script>
      </head>
      <body className="min-h-full flex flex-col bg-[var(--background)] text-slate-100 font-sans relative overflow-x-hidden">
        {/* Subtle engineering grid & high-end ambient accents */}
        <div className="fixed inset-0 pointer-events-none -z-10 print:hidden">
          <div className="absolute top-[-15%] left-[20%] w-[55vw] h-[40vw] rounded-full bg-emerald-500/[0.03] blur-[160px]" />
          <div className="absolute top-[40%] right-[-10%] w-[45vw] h-[45vw] rounded-full bg-teal-500/[0.025] blur-[160px]" />
          <div className="absolute bottom-[-10%] left-[-5%] w-[40vw] h-[40vw] rounded-full bg-blue-600/[0.02] blur-[150px]" />
        </div>

        <ToastProvider>
          <AppGate>
          <Suspense fallback={<div className="h-14 border-b border-slate-800 bg-slate-950/80" />}>
            <AppFrame>
              <Suspense fallback={<div className="flex items-center justify-center min-h-[50vh]"><div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>}>
                {children}
              </Suspense>
            </AppFrame>
          </Suspense>
          </AppGate>
        </ToastProvider>
      </body>
    </html>
  );
}

