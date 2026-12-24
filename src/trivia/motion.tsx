import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useDragControls,
  useReducedMotion,
} from 'framer-motion';
import type { PanInfo } from 'framer-motion';

/**
 * UI v2 is an admin-only motion preview. Keep the flag and the motion
 * primitives in one place so the rest of the app never needs to know how
 * the preview is persisted.
 */
export const UI_V2_STORAGE_KEY = '3via_ui_v2';

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_SOFT = [0.16, 1, 0.3, 1] as const;
export const SPRING = { type: 'spring', stiffness: 380, damping: 34, mass: 0.8 } as const;
export const QUICK_SPRING = { type: 'spring', stiffness: 520, damping: 32, mass: 0.6 } as const;

const UIV2Context = createContext(false);

export function useUIV2() {
  return useContext(UIV2Context);
}

export function UIV2Provider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <UIV2Context.Provider value={enabled}>
      <MotionConfig reducedMotion={reduced ? 'always' : 'user'}>{children}</MotionConfig>
    </UIV2Context.Provider>
  );
}

/** Sequential entrance container for lists and stat blocks. */
export function Stagger({
  children,
  className = '',
  delay = 0,
  stagger = 0.04,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  stagger?: number;
}) {
  const v2 = useUIV2();
  if (!v2) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="show"
      variants={{
        hidden: {},
        show: { transition: { delayChildren: delay, staggerChildren: stagger } },
      }}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '' }: { children: ReactNode; className?: string }) {
  const v2 = useUIV2();
  if (!v2) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 8 },
        show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: EASE_OUT } },
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * A spring-driven sheet used by the V2 preview. It keeps the current
 * mount/unmount contract used by the app, but delays the parent close until
 * the exit animation has played.
 */
export function AnimatedSheet({
  title,
  onClose,
  children,
}: {
  title: React.ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const [closing, setClosing] = useState(false);
  const reduced = useReducedMotion();
  const closeTimer = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const previousOverflow = useRef('');
  const dragControls = useDragControls();

  const requestClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    closeTimer.current = window.setTimeout(onClose, 190);
  }, [closing, onClose]);

  useEffect(() => {
    previousOverflow.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    rootRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow.current;
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestClose();
        return;
      }
      if (event.key !== 'Tab' || !rootRef.current) return;
      const focusable = Array.from(
        rootRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(node => node.offsetParent !== null);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [requestClose]);

  const onDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 650) requestClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[75] flex items-end justify-center sm:items-center">
      <motion.div
        className="absolute inset-0 bg-black/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: closing ? 0 : 1 }}
        transition={{ duration: closing ? 0.18 : 0.22, ease: EASE_OUT }}
        onClick={requestClose}
        aria-hidden="true"
      />
      <motion.div
        ref={rootRef}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : 'Dialog'}
        tabIndex={-1}
        drag="y"
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.45 }}
        dragMomentum={false}
        onDragEnd={onDragEnd}
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 36, scale: 0.985 }}
        animate={closing ? (reduced ? { opacity: 0 } : { opacity: 0, y: 36, scale: 0.985 }) : { opacity: 1, y: 0, scale: 1 }}
        transition={closing ? { duration: 0.18, ease: EASE_OUT } : SPRING}
        className="relative flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-slate-900 text-white shadow-2xl outline-none sm:rounded-3xl"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div
          className="flex shrink-0 cursor-grab touch-none justify-center pb-1 pt-2.5 active:cursor-grabbing"
          onPointerDown={event => dragControls.start(event)}
          aria-hidden="true"
        >
          <span className="h-1.5 w-10 rounded-full bg-white/25" />
        </div>
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 pb-2">
          <h3 className="text-lg font-black">{title}</h3>
          <button
            onClick={requestClose}
            aria-label="Close"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white active:scale-95"
          >
            ✕
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto px-5 pb-1">{children}</div>
      </motion.div>
    </div>,
    document.body,
  );
}

/** Dropdown-style motion wrapper used by the avatar and notification menus. */
export function V2Popover({
  open,
  children,
  className = '',
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  const v2 = useUIV2();
  if (!v2) return open ? <div className={className}>{children}</div> : null;
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: -6, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
          className={`${className} origin-top-right`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}


