import { motion } from 'framer-motion';
import { APP_CONFIG } from '@/config/app';
import type { Language } from '@/types/database';

/**
 * Custom Swiss Minimalist Brandmark: "Khata" / "খাতা" + solid Signal Orange squarish pixel dot (▪)
 */
export function BrandWordmark({
  lang,
  size = 'md',
  dark = false,
}: {
  lang: Language;
  size?: 'sm' | 'md' | 'lg';
  dark?: boolean;
}) {
  const textSize =
    size === 'lg'
      ? 'text-[28px]'
      : size === 'sm'
        ? 'text-[19px]'
        : 'text-[24px]';
  const dotSize =
    size === 'lg'
      ? 'h-[10px] w-[10px] rounded-[2.5px] mb-[4px]'
      : size === 'sm'
        ? 'h-[7px] w-[7px] rounded-[2px] mb-[2.5px]'
        : 'h-[8.5px] w-[8.5px] rounded-[2.2px] mb-[3.5px]';

  return (
    <span
      className={`inline-flex items-baseline gap-[3px] font-extrabold tracking-tight ${textSize} ${
        dark ? 'text-white' : 'text-[#111111]'
      }`}
    >
      <span>{lang === 'bn' ? APP_CONFIG.baseNameBn : APP_CONFIG.baseNameEn}</span>
      <span
        aria-hidden="true"
        className={`inline-block shrink-0 bg-[#FF4D1C] shadow-[0_0_8px_rgba(255,77,28,0.38)] ${dotSize}`}
      />
    </span>
  );
}

/**
 * Iconic Nothing OS / Swiss dot-matrix hero artwork:
 * Unmistakable matte-black 'K' (cols 0..4) + solid Signal Orange 3x3 squarish pixel dot block (cols 6..8, rows 4..6)
 */
export function DotMatrixKPixelArtwork() {
  const blackDots = new Set([
    '0-0', '0-1', '0-2', '0-3', '0-4', '0-5', '0-6',
    '1-3',
    '2-2', '2-4',
    '3-1', '3-5',
    '4-0', '4-6',
  ]);
  // Solid 3x3 squarish pixel block at bottom-right beside the foot of 'K'
  const orangePixels = new Set([
    '6-4', '7-4', '8-4',
    '6-5', '7-5', '8-5',
    '6-6', '7-6', '8-6',
  ]);

  const cols = 10;
  const rows = 7;

  return (
    <div className="mx-auto grid w-fit grid-cols-10 gap-2.5 sm:gap-3" aria-hidden="true">
      {Array.from({ length: rows }).map((_, r) =>
        Array.from({ length: cols }).map((__, c) => {
          const key = `${c}-${r}`;
          const isBlack = blackDots.has(key);
          const isOrange = orangePixels.has(key);
          return (
            <motion.span
              key={key}
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: (c + r) * 0.018, type: 'spring', stiffness: 420, damping: 28 }}
              className={`block ${
                isOrange
                  ? 'h-3.5 w-3.5 rounded-[4px] bg-[#FF4D1C] shadow-[0_0_12px_rgba(255,77,28,0.48)] sm:h-4 sm:w-4'
                  : isBlack
                    ? 'h-3.5 w-3.5 rounded-full bg-[#111111] sm:h-4 sm:w-4'
                    : 'm-auto h-1.5 w-1.5 rounded-full bg-[#111111]/12'
              }`}
            />
          );
        })
      )}
    </div>
  );
}

/**
 * Clean Swiss Minimalist ABM IT company attribution badge
 */
export function AbmItBadge({ dark = false }: { dark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-[0.04em] ${
        dark
          ? 'bg-white/10 text-white/80'
          : 'bg-[#111111]/6 text-[#4E4E4A]'
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-[1.5px] bg-[#FF4D1C]" />
      by {APP_CONFIG.company.name}
    </span>
  );
}
