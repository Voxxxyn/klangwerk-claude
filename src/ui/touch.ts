import { useEffect, useRef, useState } from 'react';
import { prepare, type InstrumentId } from '../audio/instruments';
import { audio } from '../audio/engine';

export interface SurfaceHandlers<H> {
  /** Finger landet auf einem Element mit [data-hit]. Rückgabe wird bei up() übergeben. */
  down(el: HTMLElement | SVGElement, e: PointerEvent): H | undefined;
  up?(handle: H, el: HTMLElement | SVGElement, e?: PointerEvent): void;
  /** Bewegung desselben Fingers (z. B. Bogen, Pitch-Bend). */
  move?(handle: H, el: HTMLElement | SVGElement, e: PointerEvent): void;
  /** Gleiten: beim Überstreichen anderer Elemente wird neu ausgelöst (Glissando). */
  glide?: boolean;
}

/**
 * Mehrfinger-Spielfläche mit Pointer Events.
 * - jeder Finger einzeln (pointerId), beliebig viele gleichzeitig
 * - pointercancel / Verlust der Erfassung / Fensterwechsel beenden Töne sicher
 * - keine Browsergesten (touch-action: none auf der Fläche)
 */
export function useSurface<H>(ref: React.RefObject<HTMLElement | SVGElement | null>, handlers: SurfaceHandlers<H>) {
  const h = useRef(handlers);
  h.current = handlers;
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const active = new Map<number, { el: HTMLElement | SVGElement; handle: H | undefined }>();
    const hitAt = (x: number, y: number) => {
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      const t = el?.closest('[data-hit]') as HTMLElement | SVGElement | null;
      return t && root.contains(t) ? t : null;
    };
    const end = (id: number, e?: PointerEvent) => {
      const a = active.get(id);
      if (!a) return;
      active.delete(id);
      a.el.classList.remove('on');
      if (a.handle !== undefined) h.current.up?.(a.handle, a.el, e);
    };
    const onDown = (e: PointerEvent) => {
      const t = (e.target as Element).closest?.('[data-hit]') as HTMLElement | SVGElement | null;
      if (!t || !root.contains(t)) return;
      e.preventDefault();
      audio.unlock();
      try {
        (root as Element).setPointerCapture(e.pointerId);
      } catch {
        /* */
      }
      end(e.pointerId);
      const handle = h.current.down(t, e);
      t.classList.add('on');
      active.set(e.pointerId, { el: t, handle });
    };
    const onMove = (e: PointerEvent) => {
      const a = active.get(e.pointerId);
      if (!a) return;
      if (h.current.glide) {
        const t = hitAt(e.clientX, e.clientY);
        if (t && t !== a.el) {
          end(e.pointerId, e);
          const handle = h.current.down(t, e);
          t.classList.add('on');
          active.set(e.pointerId, { el: t, handle });
          return;
        }
      }
      if (a.handle !== undefined) h.current.move?.(a.handle, a.el, e);
    };
    const onUp = (e: PointerEvent) => end(e.pointerId, e);
    const all = () => [...active.keys()].forEach((id) => end(id));
    root.addEventListener('pointerdown', onDown as EventListener);
    root.addEventListener('pointermove', onMove as EventListener);
    root.addEventListener('pointerup', onUp as EventListener);
    root.addEventListener('pointercancel', onUp as EventListener);
    root.addEventListener('lostpointercapture', onUp as EventListener);
    root.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', all);
    document.addEventListener('visibilitychange', all);
    return () => {
      all();
      root.removeEventListener('pointerdown', onDown as EventListener);
      root.removeEventListener('pointermove', onMove as EventListener);
      root.removeEventListener('pointerup', onUp as EventListener);
      root.removeEventListener('pointercancel', onUp as EventListener);
      root.removeEventListener('lostpointercapture', onUp as EventListener);
      window.removeEventListener('blur', all);
      document.removeEventListener('visibilitychange', all);
    };
  }, [ref]);
}

/** Lädt die Klänge eines oder mehrerer Instrumente; liefert Fortschritt. */
export function useInstruments(ids: InstrumentId[]) {
  const key = ids.join(',');
  const [state, setState] = useState({ ready: false, done: 0, total: 1, error: '' });
  useEffect(() => {
    let alive = true;
    const prog = new Map<string, [number, number]>();
    setState({ ready: false, done: 0, total: 1, error: '' });
    Promise.all(
      key.split(',').filter(Boolean).map((id) =>
        prepare(id as InstrumentId, (d, t) => {
          prog.set(id, [d, t]);
          if (!alive) return;
          let dd = 0;
          let tt = 0;
          for (const [a, b] of prog.values()) {
            dd += a;
            tt += b;
          }
          setState((s) => ({ ...s, done: dd, total: tt }));
        }),
      ),
    )
      .then(() => alive && setState((s) => ({ ...s, ready: true })))
      .catch((e) => alive && setState((s) => ({ ...s, error: String(e?.message ?? e) })));
    return () => {
      alive = false;
    };
  }, [key]);
  return state;
}

/** Beim Verlassen einer Instrumentenansicht alle ihre Töne beenden. */
export function useOwnerCleanup(owner: string) {
  useEffect(() => () => audio.releaseOwner(owner), [owner]);
}
