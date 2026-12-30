import { useRef, useState } from 'react';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import { ArrowRight, ChevronRight } from 'lucide-react';

export function SwipeSlider({
  label,
  onComplete,
}: {
  label: string;
  onComplete: () => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [unlocked, setUnlocked] = useState(false);
  const x = useMotionValue(0);

  const knobSize = 52;
  const padding = 6;

  const getMaxDrag = () => {
    const width = trackRef.current?.offsetWidth ?? 300;
    return Math.max(120, width - knobSize - padding * 2);
  };

  const labelOpacity = useTransform(x, [0, 120], [1, 0.15]);

  const triggerComplete = () => {
    if (unlocked) return;
    setUnlocked(true);
    setTimeout(() => {
      onComplete();
      setUnlocked(false);
      x.set(0);
    }, 180);
  };

  return (
    <div
      ref={trackRef}
      onClick={() => {
        // Also supports simple 1-tap accessibility on desktop and mobile devices
        triggerComplete();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') triggerComplete();
      }}
      className="liquid-glass-dark relative flex h-[64px] w-full cursor-pointer select-none items-center overflow-hidden rounded-full p-[6px]"
    >
      <motion.div
        drag="x"
        dragConstraints={trackRef}
        dragElastic={0.04}
        style={{ x }}
        onDragEnd={(_, info) => {
          const maxDrag = getMaxDrag();
          if (x.get() > maxDrag * 0.45 || info.velocity.x > 250) {
            x.set(maxDrag);
            triggerComplete();
          } else {
            x.set(0);
          }
        }}
        whileTap={{ scale: 0.96 }}
        className="liquid-glass-signal relative z-20 flex h-[52px] w-[52px] shrink-0 cursor-grab items-center justify-center rounded-full text-white active:cursor-grabbing"
      >
        <ArrowRight className="h-5 w-5 stroke-[2.4]" />
      </motion.div>

      <motion.span
        style={{ opacity: labelOpacity }}
        className="pointer-events-none absolute inset-0 flex items-center justify-center px-16 text-[16px] font-medium tracking-tight text-white/95"
      >
        {label}
      </motion.span>

      <motion.div
        style={{ opacity: labelOpacity }}
        className="pointer-events-none ml-auto flex items-center pr-4 text-white/40"
      >
        <ChevronRight className="-mr-2 h-4 w-4 animate-pulse" />
        <ChevronRight className="-mr-2 h-4 w-4 animate-pulse [animation-delay:150ms]" />
        <ChevronRight className="h-4 w-4 animate-pulse [animation-delay:300ms]" />
      </motion.div>
    </div>
  );
}
