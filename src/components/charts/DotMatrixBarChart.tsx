import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatMoney } from '@/lib/money';
import type { Language } from '@/types/database';
import { HelpHint } from '@/components/ui/Primitives';

export interface DotBarDatum {
  key: string;
  label: string;
  subLabel?: string;
  amount: number;
}

export const DotMatrixBarChart = React.memo(function DotMatrixBarChart({
  data,
  periodLabel,
  avgLabel,
  onPrevPeriod,
  onNextPeriod,
  canGoNext,
  hideBalances,
  lang,
}: {
  data: DotBarDatum[];
  periodLabel: string;
  avgLabel: string;
  onPrevPeriod: () => void;
  onNextPeriod: () => void;
  canGoNext: boolean;
  hideBalances: boolean;
  lang: Language;
}) {
  const maxVal = Math.max(...data.map((d) => d.amount), 1);

  // Default highlight to the peak day (matching the Tally° reference!)
  const peakIndex = data.reduce(
    (best, item, idx) => (item.amount > data[best].amount ? idx : best),
    0
  );
  const [selectedIndex, setSelectedIndex] = useState<number>(peakIndex);

  useEffect(() => {
    setSelectedIndex(peakIndex);
  }, [periodLabel, peakIndex]);

  const rows = 12;
  const cols = 3;
  const activeIdx = Math.min(selectedIndex, Math.max(0, data.length - 1));

  return (
    <div className="liquid-glass-card relative rounded-[28px] px-4 pt-5 pb-4 sm:px-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevPeriod}
            aria-label="Previous period"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFEFE9] text-[#111111] transition active:scale-90"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNextPeriod}
            disabled={!canGoNext}
            aria-label="Next period"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFEFE9] text-[#111111] transition active:scale-90 disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <span className="ml-1 text-[13px] font-semibold text-[#6C6C68]">{periodLabel}</span>
        </div>
        <HelpHint helpKey="dotChart" lang={lang} compact />
      </div>

      {/* Dot-Matrix Columns */}
      <div className="relative mt-2 grid grid-cols-7 items-end gap-1.5 pt-10 sm:gap-2.5">
        {data.map((col, colIdx) => {
          const isSelected = colIdx === activeIdx;
          const filledRows =
            col.amount <= 0
              ? 0
              : Math.max(1, Math.min(rows, Math.round((col.amount / maxVal) * rows)));

          return (
            <button
              key={col.key}
              type="button"
              onClick={() => setSelectedIndex(colIdx)}
              className="group relative flex flex-col items-center focus:outline-none"
            >
              {/* Floating Matte Black Pill Tooltip above the Selected / Peak Column */}
              {isSelected && (
                <motion.div
                  layoutId="dot-chart-tooltip"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className={`pointer-events-none absolute -top-9 z-20 whitespace-nowrap rounded-full bg-[#111111] px-2.5 py-1 text-[12px] font-bold text-white shadow-lg ${
                    colIdx === 0
                      ? 'left-0'
                      : colIdx === data.length - 1
                        ? 'right-0'
                        : ''
                  }`}
                >
                  <span className="tabular-nums">
                    {hideBalances ? '৳•••' : formatMoney(col.amount, { showDecimals: 'nonzero' })}
                  </span>
                </motion.div>
              )}

              {/* 3-dot-wide × 12-dot-tall Vertical Matrix */}
              <div className="flex flex-col gap-[3.5px] py-1">
                {Array.from({ length: rows }).map((_, rowFromTop) => {
                  const rowFromBottom = rows - 1 - rowFromTop;
                  const isFilled = rowFromBottom < filledRows;
                  return (
                    <div key={rowFromTop} className="flex gap-[3.5px]">
                      {Array.from({ length: cols }).map((__, dotCol) => (
                        <span
                          key={dotCol}
                          className={`block rounded-full transition-all duration-200 ${
                            isFilled
                              ? isSelected
                                ? 'h-[6px] w-[6px] bg-[#FF4D1C] shadow-[0_0_6px_rgba(255,77,28,0.45)] sm:h-[6.5px] sm:w-[6.5px]'
                                : 'h-[6px] w-[6px] bg-[#111111] sm:h-[6.5px] sm:w-[6.5px]'
                              : 'h-[4px] w-[4px] m-[1px] bg-[#D6D6CE]'
                          }`}
                        />
                      ))}
                    </div>
                  );
                })}
              </div>

              <span
                className={`mt-2 text-[12px] transition-colors ${
                  isSelected
                    ? 'font-extrabold text-[#111111]'
                    : 'font-medium text-[#8E8E8A] group-hover:text-[#111111]'
                }`}
              >
                {col.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Footer Metadata matching reference ("Week 48" left, "Avg ৳1,467 / day" right) */}
      <div className="mt-4 flex items-center justify-between border-t border-[#111111]/6 pt-3 text-[12px] font-medium text-[#8E8E8A]">
        <span>{data[activeIdx]?.subLabel || periodLabel}</span>
        <span className="tabular-nums font-semibold text-[#4E4E4A]">{avgLabel}</span>
      </div>
    </div>
  );
});
