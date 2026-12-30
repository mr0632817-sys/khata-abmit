import React from 'react';
import { APP_CONFIG } from '@/config/app';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const isBn = document.documentElement.lang === 'bn';

    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#EFEFE9] p-6 text-[#111111]">
        <div className="liquid-glass-card w-full max-w-md rounded-[32px] p-7 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center gap-0.5 rounded-2xl bg-[#111111] text-[22px] font-extrabold text-white">
            <span>K</span>
            <span className="mt-2.5 h-2.5 w-2.5 rounded-[2.5px] bg-[#FF4D1C]" />
          </div>
          <h1 className="mt-4 text-[22px] font-extrabold">
            {isBn ? 'কিছু একটা সমস্যা হয়েছে' : 'Something went wrong'}
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[#5E5E5A]">
            {isBn
              ? 'চিন্তার কিছু নেই — আপনার কোনো হিসাব নষ্ট হয়নি। নিচের বাটনে চাপ দিয়ে আবার চালু করুন।'
              : `No data was lost. Tap below to reload ${APP_CONFIG.name} cleanly.`}
          </p>
          {this.state.message && (
            <p className="mt-3 rounded-2xl bg-[#EFEFE9] px-3 py-2 text-[12px] text-[#7C7C78]">
              {this.state.message}
            </p>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="liquid-glass-dark mt-5 min-h-[52px] w-full rounded-full text-[16px] font-bold text-white"
          >
            {isBn ? 'আবার চালু করুন' : `Reload ${APP_CONFIG.name}`}
          </button>
          <p className="mt-4 text-[11px] font-semibold text-[#8E8E8A]">
            {APP_CONFIG.company.copyright} · {APP_CONFIG.company.phoneDisplay}
          </p>
        </div>
      </div>
    );
  }
}
