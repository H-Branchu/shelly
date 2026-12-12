import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { clampView, zoomView, type ViewBox, type ViewLimits } from "./mapView";

type Options = {
  limits: ViewLimits;
  initial: ViewBox;
};

/**
 * Pan, zoom and keyboard control shared by the festival map and the god map:
 * drag to pan, wheel / pinch / double-click / +/- to zoom, arrows to move, 0 to
 * reset. Anything with `data-marker` is left alone so markers keep their own
 * clicks and drags.
 */
export function useMapView({ limits, initial }: Options) {
  const [view, setView] = useState<ViewBox>(initial);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    vx: number;
    vy: number;
    sx: number;
    sy: number;
    moved: boolean;
  } | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ distance: number; w: number } | null>(null);
  const suppressClickRef = useRef(false);

  const viewRef = useRef(view);
  viewRef.current = view;

  const { minW, maxW } = limits;
  const lim = useRef(limits);
  lim.current = limits;

  const zoomBy = useCallback((factor: number, anchor?: { fx: number; fy: number }) => {
    setView((prev) => zoomView(prev, factor, lim.current, anchor));
  }, []);

  const reset = useCallback(() => setView(initial), [initial]);

  /** Centre on a point (SVG units) at a given zoom width. */
  const focusOn = useCallback((x: number, y: number, size: number, yBias = 0.5) => {
    setView(clampView({ x: x - size / 2, y: y - size * yBias, w: size, h: size }, lim.current));
  }, []);

  /**
   * Where a screen point sits in the current view (0..1 each way). Uses the SVG's
   * own transform, so it stays right when the pane is wider than tall and the map
   * is centred with empty bars at the sides.
   */
  const anchorAt = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return undefined;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const p = pt.matrixTransform(ctm.inverse());
    const v = viewRef.current;
    return {
      fx: Math.max(0, Math.min(1, (p.x - v.x) / v.w)),
      fy: Math.max(0, Math.min(1, (p.y - v.y) / v.h)),
    };
  }, []);

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    if ((e.target as Element).closest("[data-marker]")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = { distance: Math.hypot(b.x - a.x, b.y - a.y), w: view.w };
      dragRef.current = null;
      return;
    }

    if (e.button !== 0) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      vx: view.x,
      vy: view.y,
      // The map is fitted inside the pane, so one screen pixel is the same distance both ways.
      sx: view.w / Math.max(1, Math.min(rect.width, rect.height)),
      sy: view.h / Math.max(1, Math.min(rect.width, rect.height)),
      moved: false,
    };
  }

  function onPointerMove(e: PointerEvent<SVGSVGElement>) {
    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (pointersRef.current.size === 2 && pinchRef.current) {
      const [a, b] = [...pointersRef.current.values()];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      if (dist > 0 && pinchRef.current.distance > 0) {
        const nextW = Math.max(
          minW,
          Math.min(maxW, pinchRef.current.w * (pinchRef.current.distance / dist)),
        );
        setView((prev) =>
          clampView(
            {
              x: prev.x + (prev.w - nextW) / 2,
              y: prev.y + (prev.h - nextW) / 2,
              w: nextW,
              h: nextW,
            },
            lim.current,
          ),
        );
      }
      return;
    }

    const d = dragRef.current;
    if (!d) return;
    if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 5) {
      d.moved = true;
      suppressClickRef.current = true;
    }
    setView((prev) =>
      clampView(
        {
          ...prev,
          x: d.vx - (e.clientX - d.startX) * d.sx,
          y: d.vy - (e.clientY - d.startY) * d.sy,
        },
        lim.current,
      ),
    );
  }

  function onPointerUp(e: PointerEvent<SVGSVGElement>) {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (dragRef.current?.moved) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
    dragRef.current = null;
  }

  function onDoubleClick(e: MouseEvent<SVGSVGElement>) {
    if ((e.target as Element).closest("[data-marker]")) return;
    zoomBy(0.65, anchorAt(e.clientX, e.clientY));
  }

  /** Handles arrows, +/-, 0. Returns true when it used the key. */
  function onKeyDown(e: KeyboardEvent<HTMLElement>): boolean {
    const step = view.w * 0.14;
    const pan = (dx: number, dy: number) => {
      e.preventDefault();
      setView((v) => clampView({ ...v, x: v.x + dx, y: v.y + dy }, lim.current));
      return true;
    };
    if (e.key === "ArrowUp") return pan(0, -step);
    if (e.key === "ArrowDown") return pan(0, step);
    if (e.key === "ArrowLeft") return pan(-step, 0);
    if (e.key === "ArrowRight") return pan(step, 0);
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomBy(0.75);
      return true;
    }
    if (e.key === "-") {
      e.preventDefault();
      zoomBy(1.33);
      return true;
    }
    if (e.key === "0") {
      e.preventDefault();
      reset();
      return true;
    }
    return false;
  }

  // A non-passive listener, because React's onWheel can't stop the page scrolling.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: globalThis.WheelEvent) => {
      e.preventDefault();
      zoomBy(e.deltaY < 0 ? 0.84 : 1.19, anchorAt(e.clientX, e.clientY));
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [zoomBy, anchorAt]);

  return {
    view,
    setView,
    svgRef,
    zoomBy,
    reset,
    focusOn,
    canZoomIn: view.w > minW + 1,
    canZoomOut: view.w < maxW - 1,
    /** True right after a pan, so the click that ends a drag can be ignored. */
    wasDragged: () => suppressClickRef.current,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onDoubleClick,
    onKeyDown,
  };
}
