import { useCallback, useLayoutEffect, useState } from 'react';

const GAP = 6;
const VIEWPORT_PADDING = 8;

/**
 * Computes fixed viewport coordinates for a floating panel anchored to a
 * trigger inside a native <dialog>. Flips above the trigger when there isn't
 * enough space below, clamps horizontally inside the viewport, and stays
 * anchored while scrolling or resizing.
 */
export default function usePopoverPosition({ open, portalNode, triggerRef, panelRef, width }) {
  const [panelStyle, setPanelStyle] = useState(null);
  const [placement, setPlacement] = useState('bottom');

  const reposition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const panelWidth = Math.min(width, viewportWidth - VIEWPORT_PADDING * 2);

    let left = rect.left;
    if (left + panelWidth > viewportWidth - VIEWPORT_PADDING) {
      left = viewportWidth - VIEWPORT_PADDING - panelWidth;
    }
    left = Math.max(VIEWPORT_PADDING, left);

    const panelHeight = panelRef.current?.offsetHeight || 0;
    const spaceBelow = Math.max(0, viewportHeight - rect.bottom - GAP - VIEWPORT_PADDING);
    const spaceAbove = Math.max(0, rect.top - GAP - VIEWPORT_PADDING);
    const placeTop = panelHeight > 0 && spaceBelow < panelHeight && spaceAbove > spaceBelow;

    setPlacement(placeTop ? 'top' : 'bottom');
    setPanelStyle({
      position: 'fixed',
      left: `${Math.round(left)}px`,
      width: `${Math.round(panelWidth)}px`,
      ...(placeTop
        ? { bottom: `${Math.round(viewportHeight - rect.top + GAP)}px` }
        : { top: `${Math.round(rect.bottom + GAP)}px` }),
      zIndex: 60,
    });
  }, [panelRef, triggerRef, width]);

  useLayoutEffect(() => {
    if (!open || !portalNode) return undefined;
    reposition();
    const frame = requestAnimationFrame(reposition);
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open, portalNode, reposition]);

  return { panelStyle, placement };
}
