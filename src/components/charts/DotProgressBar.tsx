import React from 'react';

export const DotProgressBar = React.memo(function DotProgressBar({
  ratio,
  dots = 16,
  dark = false,
  accent = false,
}: {
  ratio: number;
  dots?: number;
  dark?: boolean;
  accent?: boolean;
}) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const filled = Math.round(clamped * dots);

  return (
    <div className="flex items-center justify-between gap-1" aria-hidden="true">
      {Array.from({ length: dots }).map((_, i) => {
        const isOn = i < filled;
        return (
          <span
            key={i}
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              isOn
                ? accent
                  ? 'bg-[#FF4D1C]'
                  : dark
                    ? 'bg-white'
                    : 'bg-[#111111]'
                : dark
                  ? 'bg-white/20'
                  : 'bg-[#111111]/14'
            }`}
          />
        );
      })}
    </div>
  );
});
