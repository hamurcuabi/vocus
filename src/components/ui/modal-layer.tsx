'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

let openLayers = 0;

/**
 * Renders a full-screen dialog directly under <body>. Inside the page a `fixed` element is sized by
 * any ancestor with a blur, filter or transform (the top bar has one), not by the screen.
 * Also stops the page behind from scrolling while a dialog is open.
 */
export function ModalLayer({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    if (openLayers++ === 0) {
      // Keep the page from shifting when its scrollbar disappears.
      root.style.paddingRight = `${window.innerWidth - root.clientWidth}px`;
      root.style.overflow = 'hidden';
    }
    return () => {
      if (--openLayers === 0) {
        root.style.paddingRight = '';
        root.style.overflow = '';
      }
    };
  }, []);
  return createPortal(children, document.body);
}
