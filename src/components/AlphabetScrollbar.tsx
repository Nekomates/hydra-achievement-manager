import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { cn } from '@/lib/utils';

const CHARS = ['0-9', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];
const CHAR_COUNT = CHARS.length;

interface AlphabetScrollbarProps {
  onCharSelect: (char: string) => void;
  activeChar?: string | null;
  availableChars?: Set<string>;
}

const normalize = (c: string) => (c === '0-9' ? '#' : c);

const AlphabetScrollbar: React.FC<AlphabetScrollbarProps> = ({
  onCharSelect,
  activeChar = null,
  availableChars,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const lastSelectedRef = useRef<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pointerPos, setPointerPos] = useState<number | null>(null);

  const activeIndex = useMemo(() => {
    if (!activeChar) return -1;
    return CHARS.indexOf(activeChar);
  }, [activeChar]);

  const resolveNearestAvailable = useCallback(
    (index: number): string => {
      const clamped = Math.max(0, Math.min(CHAR_COUNT - 1, index));
      const direct = CHARS[clamped];
      if (!availableChars || availableChars.size === 0) return direct;
      if (availableChars.has(normalize(direct))) return direct;

      for (let offset = 1; offset < CHAR_COUNT; offset++) {
        const up = clamped - offset;
        if (up >= 0 && availableChars.has(normalize(CHARS[up]))) {
          return CHARS[up];
        }
        const down = clamped + offset;
        if (down < CHAR_COUNT && availableChars.has(normalize(CHARS[down]))) {
          return CHARS[down];
        }
      }
      return direct;
    },
    [availableChars],
  );

  const getFloatPosFromY = useCallback((clientY: number): number | null => {
    const el = trackRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) return null;
    const ratio = (clientY - rect.top) / rect.height;
    return Math.max(0, Math.min(CHAR_COUNT - 1, ratio * CHAR_COUNT - 0.5));
  }, []);

  const selectAtY = useCallback(
    (clientY: number) => {
      const pos = getFloatPosFromY(clientY);
      if (pos === null) return;
      setPointerPos(pos);
      const char = resolveNearestAvailable(Math.round(pos));
      if (lastSelectedRef.current !== char) {
        lastSelectedRef.current = char;
        onCharSelect(char);
      }
    },
    [getFloatPosFromY, resolveNearestAvailable, onCharSelect],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      lastSelectedRef.current = null;
      setDragging(true);
      selectAtY(e.clientY);
    },
    [selectAtY],
  );

  useEffect(() => {
    if (!dragging) return;

    const onMove = (e: PointerEvent) => {
      selectAtY(e.clientY);
    };
    const onUp = () => {
      setDragging(false);
      setPointerPos(null);
      lastSelectedRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragging, selectAtY]);

  // Smooth focal point: follows pointer on hover/drag, or glides along activeIndex on scroll
  const focalPos = pointerPos !== null ? pointerPos : activeIndex >= 0 ? activeIndex : null;
  const isPointerActive = pointerPos !== null;

  return (
    <nav
      ref={trackRef}
      onPointerDown={handlePointerDown}
      onPointerMove={(e) => {
        if (!dragging) {
          const pos = getFloatPosFromY(e.clientY);
          if (pos !== null) setPointerPos(pos);
        }
      }}
      onPointerLeave={() => {
        if (!dragging) setPointerPos(null);
      }}
      aria-label="Alphabetical index"
      className="relative flex h-full w-6 touch-none flex-col items-end justify-between pr-1.5 select-none cursor-pointer"
    >
      {/* Smoothly gliding vertical indicator synced to active scroll letter */}
      {activeIndex >= 0 && (
        <span
          aria-hidden
          className="pointer-events-none absolute right-0 w-[2px] -translate-y-1/2 rounded-full bg-foreground"
          style={{
            height: 12,
            top: `${((activeIndex + 0.5) / CHAR_COUNT) * 100}%`,
            transition: 'top 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease',
          }}
        />
      )}

      {CHARS.map((char, i) => {
        const isAvailable = !availableChars || availableChars.has(normalize(char));
        const isActive = activeChar === char;

        let proximity = 0;
        if (focalPos !== null) {
          const radius = isPointerActive ? 2.8 : 1.8;
          const dist = Math.abs(i - focalPos);
          if (dist < radius) {
            proximity = Math.cos((dist / radius) * (Math.PI / 2));
          }
        }

        const scaleBoost = dragging ? 0.55 : isPointerActive ? 0.35 : 0.22;
        const shiftBoost = dragging ? 10 : isPointerActive ? 5 : 3;
        const scale = 1 + proximity * scaleBoost;
        const shiftX = -(proximity * shiftBoost);

        return (
          <div
            key={char}
            className="relative flex w-full flex-1 items-center justify-end pointer-events-none"
          >
            <span
              className={cn(
                'inline-flex items-center justify-center text-[10px] leading-none tabular-nums will-change-transform',
                isActive
                  ? 'font-semibold text-foreground'
                  : proximity > 0.45 && isAvailable
                    ? 'font-medium text-foreground'
                    : isAvailable
                      ? 'font-medium text-muted-foreground-2'
                      : 'font-normal text-muted-foreground-2/25',
              )}
              style={{
                transform: `translateX(${shiftX.toFixed(2)}px) scale(${scale.toFixed(3)})`,
                transition: dragging
                  ? 'transform 60ms linear, color 120ms ease'
                  : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), color 180ms ease',
              }}
            >
              {normalize(char)}
            </span>
          </div>
        );
      })}
    </nav>
  );
};

export default AlphabetScrollbar;
