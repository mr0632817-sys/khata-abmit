import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, HelpCircle, X } from 'lucide-react';
import { splitMoneyParts } from '@/lib/money';
import { getCopy, type HelpKey } from '@/config/i18n';
import type { Language } from '@/types/database';

export function AmountDisplay({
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
}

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
            className="fixed inset-0 z-[90] flex items-end justify-center bg-black/35 p-4 backdrop-blur-sm sm:items-center"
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
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 backdrop-blur-[6px] sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.4 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34, mass: 0.9 }}
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass-card flex max-h-[92dvh] w-full max-w-lg sm:max-w-xl flex-col overflow-hidden rounded-t-[32px] sm:rounded-[32px]"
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

export function SwissSelect({
  value,
  onChange,
  options,
  className = '',
  buttonClassName = '',
  menuAlign = 'left',
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  className?: string;
  buttonClassName?: string;
  menuAlign?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value) ?? options[0];

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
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

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className={`liquid-glass-card absolute z-50 mt-1.5 max-h-60 min-w-full overflow-y-auto rounded-2xl border border-[#111111]/10 bg-white/95 p-1.5 shadow-xl ${
              menuAlign === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-[13.5px] font-semibold transition ${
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
        )}
      </AnimatePresence>
    </div>
  );
}
