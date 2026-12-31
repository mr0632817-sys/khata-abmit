import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, HelpCircle, X } from 'lucide-react';
import { splitMoneyParts } from '@/lib/money';
import { getCopy, type HelpKey } from '@/config/i18n';
import type { Language } from '@/types/database';

export const AmountDisplay = React.memo(function AmountDisplay({
  value,
  hidden = false,
  className = '',
  fractionClassName = 'text-[#8E8E8A]',
  showPlus = false,
  showDecimals = 'always',
}: {
  value: number;
  hidden?: boolean;
  className?: string;
  fractionClassName?: string;
  showPlus?: boolean;
  showDecimals?: 'always' | 'nonzero' | 'never';
}) {
  if (hidden) {
    return <span className={`tabular-nums tracking-tight ${className}`}>৳••••••</span>;
  }

  const parts = splitMoneyParts(value);
  const prefix = parts.sign || (showPlus && value > 0 ? '+' : '');
  const showFrac = showDecimals === 'always' || (showDecimals === 'nonzero' && parts.hasFraction);

  return (
    <span className={`tabular-nums tracking-tight ${className}`}>
      <span>
        {prefix}
        {parts.symbol}
        {parts.whole}
      </span>
      {showFrac && <span className={fractionClassName}>{parts.fraction}</span>}
    </span>
  );
});

export function HelpHint({
  helpKey,
  lang,
  dark = false,
  compact = false,
}: {
  helpKey: HelpKey;
  lang: Language;
  dark?: boolean;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const t = getCopy(lang);
  const info = t.help[helpKey];

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={info.title}
        title={t.common.howItWorks}
        className={`inline-flex items-center justify-center rounded-full transition-transform active:scale-90 ${
          compact ? 'h-7 w-7' : 'h-8 w-8'
        } ${
          dark
            ? 'bg-white/10 text-white/75 hover:bg-white/18 hover:text-white'
            : 'bg-[#111111]/6 text-[#5E5E5A] hover:bg-[#111111]/12 hover:text-[#111111]'
        }`}
      >
        <HelpCircle className={compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-end justify-center bg-black/38 p-4 sm:items-center"
            onClick={(e) => {
              e.stopPropagation();
              setOpen(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="liquid-glass-card w-full max-w-md rounded-[28px] p-6 text-left text-[#111111]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#FF4D1C]/12 text-[#FF4D1C]">
                    <HelpCircle className="h-5 w-5" />
                  </span>
                  <h3 className="text-lg font-bold leading-snug text-[#111111]">{info.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#111111]/6 text-[#111111] transition hover:bg-[#111111]/12"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3.5 text-[16px] leading-relaxed text-[#2C2C2A]">{info.body}</p>
              <div className="mt-4 rounded-2xl bg-[#EFEFE9] px-4 py-3 text-[15px] leading-relaxed text-[#4E4E4A]">
                {info.example}
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="mt-5 flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#111111] text-[16px] font-semibold text-white transition active:scale-[0.98]"
              >
                {t.common.close}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export function SegmentedPill<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  compact = false,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`relative isolate inline-flex w-full rounded-full bg-[#E3E3DC]/90 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.06)] ${
        compact ? 'min-h-[42px]' : 'min-h-[50px]'
      }`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`relative z-10 flex flex-1 items-center justify-center rounded-full px-3 font-semibold transition-colors ${
              compact ? 'text-[14px]' : 'text-[15px]'
            } ${active ? 'text-white' : 'text-[#555552] hover:text-[#111111]'}`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                className="absolute inset-0 -z-10 rounded-full bg-[#111111] shadow-[0_6px_16px_-4px_rgba(17,17,17,0.45)]"
              />
            )}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function BottomSheet({
  open,
  onClose,
  title,
  headerRight,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/42 sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%', opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.6 }}
            transition={{ type: 'spring', stiffness: 430, damping: 38, mass: 0.82 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-lg sm:max-w-xl flex-col overflow-hidden rounded-t-[32px] border border-white/90 bg-[#FAFAF8] shadow-[0_24px_60px_-14px_rgba(17,17,17,0.34)] will-change-transform sm:rounded-[32px]"
            style={{ paddingBottom: 'max(1rem, var(--safe-bottom))' }}
          >
            <div className="flex flex-col items-center pt-2.5 pb-1 sm:hidden">
              <div className="h-1.5 w-11 rounded-full bg-[#111111]/15" />
            </div>
            {(title || headerRight) && (
              <div className="flex items-center justify-between gap-3 px-6 pt-3 pb-3 sm:px-7 sm:pt-5">
                <h2 className="text-[20px] font-bold tracking-tight text-[#111111] sm:text-[22px]">{title}</h2>
                <div className="flex items-center gap-2">
                  {headerRight}
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-[#111111]/6 text-[#111111] transition hover:bg-[#111111]/12 active:scale-95"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
            )}
            <div className="flex-1 overflow-y-auto px-6 pb-4 sm:px-7 sm:pb-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function InlineHint({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#111111]/6 bg-[#EFEFE9]/85 px-3.5 py-2.5 text-[14px] leading-relaxed text-[#4E4E4A]">
      {children}
    </div>
  );
}

interface PopoverPosition {
  top?: number;
  bottom?: number;
  left?: number;
  right?: number;
  minWidth: number;
  maxWidth: number;
  maxHeight: number;
  opensUp: boolean;
}

export function SwissSelect({
  value,
  onChange,
  options,
  className = '',
  buttonClassName = '',
  menuAlign = 'left',
  sheetTitle,
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  className?: string;
  buttonClassName?: string;
  menuAlign?: 'left' | 'right';
  sheetTitle?: string;
}) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640
  );
  const [popoverPos, setPopoverPos] = useState<PopoverPosition>({
    top: 0,
    left: 12,
    minWidth: 196,
    maxWidth: 320,
    maxHeight: 260,
    opensUp: false,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw < 640) {
      setIsMobile(true);
      return;
    }
    setIsMobile(false);
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    // Reserve clearance above the floating bottom dock on sm–md tablets (<1024px)
    const bottomSafe = vw < 1024 ? 104 : 16;
    const topSafe = 16;
    const gap = 6;
    const spaceBelow = vh - rect.bottom - bottomSafe - gap;
    const spaceAbove = rect.top - topSafe - gap;
    const estimatedHeight = Math.min(280, options.length * 42 + 16);
    const opensUp = spaceBelow < Math.min(estimatedHeight, 180) && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(280, opensUp ? spaceAbove : spaceBelow));
    const maxWidth = Math.max(200, Math.min(360, vw - 24));
    const minWidth = Math.min(maxWidth, Math.max(rect.width, 196));

    if (menuAlign === 'right') {
      const rawRight = vw - rect.right;
      const maxAllowedRight = Math.max(12, vw - minWidth - 12);
      const right = Math.max(12, Math.min(rawRight, maxAllowedRight));
      setPopoverPos({
        top: opensUp ? undefined : rect.bottom + gap,
        bottom: opensUp ? vh - rect.top + gap : undefined,
        right,
        minWidth,
        maxWidth,
        maxHeight,
        opensUp,
      });
    } else {
      const left = Math.max(12, Math.min(rect.left, vw - minWidth - 12));
      setPopoverPos({
        top: opensUp ? undefined : rect.bottom + gap,
        bottom: opensUp ? vh - rect.top + gap : undefined,
        left,
        minWidth,
        maxWidth,
        maxHeight,
        opensUp,
      });
    }
  }, [menuAlign, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (isMobile) return;
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const onReposition = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      updatePosition();
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
  }, [open, isMobile, updatePosition]);

  const selected = options.find((o) => o.value === value) ?? options[0];

  const portalContent =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {open &&
              (isMobile ? (
                <motion.div
                  key="swiss-select-mobile-sheet"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.16 }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                  }}
                  className="fixed inset-0 z-[120] flex items-end justify-center bg-black/45"
                >
                  <motion.div
                    ref={menuRef}
                    role="listbox"
                    aria-label={sheetTitle || selected?.label || 'Options'}
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '100%' }}
                    transition={{ type: 'spring', stiffness: 420, damping: 36, mass: 0.85 }}
                    onClick={(e) => e.stopPropagation()}
                    style={{ paddingBottom: 'max(1.25rem, var(--safe-bottom))' }}
                    className="flex max-h-[75dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[30px] border-t border-[#111111]/10 bg-white shadow-[0_-18px_48px_-12px_rgba(0,0,0,0.28)]"
                  >
                    <div className="flex flex-col items-center pt-2.5 pb-1">
                      <div className="h-1.5 w-11 rounded-full bg-[#111111]/15" />
                    </div>
                    <div className="flex items-center justify-between gap-3 border-b border-[#111111]/8 px-5 pt-2 pb-3">
                      <span className="truncate text-[16px] font-extrabold text-[#111111]">
                        {sheetTitle || selected?.label || ''}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpen(false);
                        }}
                        aria-label="Close"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFEFE9] text-[#111111] transition active:scale-95"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex-1 space-y-1 overflow-y-auto overscroll-contain p-3">
                      {options.map((opt) => {
                        const active = opt.value === value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="option"
                            aria-selected={active}
                            onClick={(e) => {
                              e.stopPropagation();
                              onChange(opt.value);
                              setOpen(false);
                            }}
                            className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-left text-[15px] font-semibold transition active:scale-[0.99] ${
                              active
                                ? 'bg-[#111111] text-white shadow-sm'
                                : 'text-[#111111] hover:bg-[#EFEFE9]'
                            }`}
                          >
                            <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                            {active && <Check className="h-4 w-4 shrink-0 text-[#FF4D1C]" />}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                </motion.div>
              ) : (
                <motion.div
                  key="swiss-select-desktop-popover"
                  ref={menuRef}
                  role="listbox"
                  aria-label={sheetTitle || selected?.label || 'Options'}
                  initial={{ opacity: 0, y: popoverPos.opensUp ? 6 : -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: popoverPos.opensUp ? 4 : -4, scale: 0.98 }}
                  transition={{ duration: 0.14 }}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    position: 'fixed',
                    top: popoverPos.top,
                    bottom: popoverPos.bottom,
                    left: popoverPos.left,
                    right: popoverPos.right,
                    minWidth: popoverPos.minWidth,
                    maxWidth: popoverPos.maxWidth,
                    maxHeight: popoverPos.maxHeight,
                  }}
                  className="z-[120] overflow-y-auto overscroll-contain rounded-2xl border border-[#111111]/12 bg-white p-1.5 shadow-[0_20px_50px_-12px_rgba(17,17,17,0.28)]"
                >
                  {options.map((opt) => {
                    const active = opt.value === value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={(e) => {
                          e.stopPropagation();
                          onChange(opt.value);
                          setOpen(false);
                        }}
                        className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-[13.5px] font-semibold transition ${
                          active
                            ? 'bg-[#111111] text-white'
                            : 'text-[#2C2C2A] hover:bg-[#EFEFE9]'
                        }`}
                      >
                        <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#FF4D1C]" />}
                      </button>
                    );
                  })}
                </motion.div>
              ))}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 text-left transition outline-none ${buttonClassName}`}
      >
        <span className="min-w-0 flex-1 truncate">{selected?.label ?? ''}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#6C6C68] transition-transform duration-150 ${
            open ? 'rotate-180 text-[#111111]' : ''
          }`}
        />
      </button>
      {portalContent}
    </div>
  );
}
