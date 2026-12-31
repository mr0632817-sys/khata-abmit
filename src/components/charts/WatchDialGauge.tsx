import React from 'react';
import { motion } from 'framer-motion';

const TOTAL_TICKS = 60;
const DIAL_TICKS = Array.from({ length: TOTAL_TICKS }, (_, i) => {
  const angleDeg = i * (360 / TOTAL_TICKS) - 90;
  const angleRad = (angleDeg * Math.PI) / 180;
  const isMajor = i % 5 === 0;
  const rOuter = 71;
  const rInner = isMajor ? 58.5 : 63;
  return {
    i,
    isMajor,
    x1: Number((80 + rInner * Math.cos(angleRad)).toFixed(2)),
    y1: Number((80 + rInner * Math.sin(angleRad)).toFixed(2)),
    x2: Number((80 + rOuter * Math.cos(angleRad)).toFixed(2)),
    y2: Number((80 + rOuter * Math.sin(angleRad)).toFixed(2)),
  };
});

export const WatchDialGauge = React.memo(function WatchDialGauge({
  percent,
  label,
  usedSuffix,
}: {
  percent: number;
  label: string;
  usedSuffix: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const isWarning = percent >= 85;
  const activeTicks = Math.round((clamped / 100) * TOTAL_TICKS);
  const handAngle = (clamped / 100) * 360;

  return (
    <div className="flex flex-col items-center justify-between">
      <div className="relative h-[142px] w-[142px] sm:h-[156px] sm:w-[156px]">
        <svg viewBox="0 0 160 160" className="h-full w-full">
          {DIAL_TICKS.map(({ i, isMajor, x1, y1, x2, y2 }) => {
            const isFilled = i < activeTicks;

            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={
                  isFilled
                    ? isWarning && i >= Math.floor(TOTAL_TICKS * 0.78)
                      ? '#FF4D1C'
                      : '#111111'
                    : '#D4D4CD'
                }
                strokeWidth={isMajor ? 2.1 : 1.4}
                strokeLinecap="round"
              />
            );
          })}

          {/* Inner subtle dial ring */}
          <circle cx="80" cy="80" r="46" fill="none" stroke="rgba(17,17,17,0.06)" strokeWidth="1" />

          {/* Matte Obsidian Watch Center Hub */}
          <circle cx="80" cy="80" r="29" fill="#111111" />
          <circle
            cx="80"
            cy="80"
            r="28.5"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1"
          />

          {/* Sleek 3-spoke Braun/Nothing hand strictly centered at (80, 80) */}
          <g transform="translate(80, 80)">
            <motion.g
              initial={{ rotate: 0 }}
              animate={{ rotate: handAngle }}
              transition={{ type: 'spring', stiffness: 120, damping: 18 }}
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="-17"
                stroke="#FFFFFF"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <line
                x1="0"
                y1="0"
                x2="12"
                y2="8"
                stroke="#FFFFFF"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeOpacity="0.85"
              />
              <line
                x1="0"
                y1="0"
                x2="-12"
                y2="8"
                stroke="#FFFFFF"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeOpacity="0.85"
              />
              <circle cx="0" cy="0" r="3.4" fill="#FF4D1C" />
            </motion.g>
          </g>
        </svg>
      </div>

      <p className="mt-2 text-center text-[13px] font-medium text-[#6C6C68]">
        {label} ·{' '}
        <span className={`tabular-nums font-bold ${isWarning ? 'text-[#FF4D1C]' : 'text-[#111111]'}`}>
          {Math.round(percent)}%
        </span>{' '}
        {usedSuffix}
      </p>
    </div>
  );
});
