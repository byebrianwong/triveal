"use client";

import { useCallback, useRef, useState } from "react";
import type { PanelSize } from "@/lib/cast/poses";

export interface MeasuredPanel extends PanelSize {
  /** A phone keyboard is up, so space is tight. */
  typing: boolean;
}

/** A balloon's padding and border, top and bottom together. */
const BALLOON_EDGES = 33;

/** Used where nothing can be measured, such as in tests: a typical phone. */
const TYPICAL: MeasuredPanel = { width: 334, height: 480, balloon: 150, typing: false };

/**
 * Measure a comic panel and the text in its balloon, now and whenever either
 * changes size, so the drawing can be fitted around the words.
 *
 * Put `panelRef` on the panel and `textRef` on the text inside the balloon.
 * The first measurement happens before the browser paints.
 */
export function useMeasuredPanel() {
  const [size, setSize] = useState<MeasuredPanel>(TYPICAL);
  const textRef = useRef<HTMLDivElement>(null);

  const panelRef = useCallback((panel: HTMLElement | null) => {
    if (!panel || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const next: MeasuredPanel = {
        width: panel.clientWidth,
        height: panel.clientHeight,
        balloon: (textRef.current?.offsetHeight ?? 0) + BALLOON_EDGES,
        typing: panel.closest('[data-keyboard="up"]') !== null,
      };
      // Hidden, for instance inside a closed section: keep the last size.
      if (next.width === 0) return;
      setSize((prev) =>
        prev.width === next.width &&
        prev.height === next.height &&
        prev.balloon === next.balloon &&
        prev.typing === next.typing
          ? prev
          : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    if (textRef.current) observer.observe(textRef.current);
    return () => observer.disconnect();
  }, []);

  return { size, panelRef, textRef };
}
