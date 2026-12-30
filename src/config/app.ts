export const APP_CONFIG = {
  /** Base wordmark without symbol (BrandMark appends the custom Signal Orange squarish pixel dot) */
  baseNameEn: 'Khata',
  baseNameBn: 'খাতা',
  /** Plain-text label with square dot symbol (for titles, PDFs, exports, toasts) */
  name: 'Khata▪',
  nameBn: 'খাতা▪',
  version: '1.0',
  currencyCode: 'BDT',
  currencySymbol: '৳',
  timezone: 'Asia/Dhaka',
  repoUrl: 'https://github.com/mr0632817-sys/khata-abmit',
  liveUrl: 'https://mr0632817-sys.github.io/khata-abmit/',
  /** Official Company Branding (ABM IT) */
  company: {
    name: 'ABM IT',
    taglineEn: 'Finance software built for Bangladesh',
    taglineBn: 'বাংলাদেশের জন্য তৈরি আধুনিক অফলাইন হিসাব অ্যাপ',
    locationEn: 'Dhaka, Bangladesh',
    locationBn: 'ঢাকা, বাংলাদেশ',
    phoneDisplay: '+880 1312-567083',
    phoneRaw: '+8801312567083',
    whatsappUrl: 'https://wa.me/8801312567083',
    email: 'iftiazabm@gmail.com',
    copyright: '© 2026 ABM IT · Dhaka, Bangladesh',
  },
  /** Quick fee presets for Bangladesh MFS / Bank transfers */
  feePresets: [
    { id: 'free', mode: 'amount' as const, value: 0, labelEn: '৳0 Free', labelBn: '৳0 ফ্রি' },
    { id: 'send5', mode: 'amount' as const, value: 5, labelEn: '৳5', labelBn: '৳5' },
    { id: 'send10', mode: 'amount' as const, value: 10, labelEn: '৳10', labelBn: '৳10' },
    { id: 'nagad', mode: 'percent' as const, value: 1.25, labelEn: '1.25% Nagad', labelBn: '1.25% নগদ' },
    { id: 'priyo', mode: 'percent' as const, value: 1.49, labelEn: '1.49% Priyo', labelBn: '1.49% প্রিয়' },
    { id: 'bkash', mode: 'percent' as const, value: 1.85, labelEn: '1.85% bKash', labelBn: '1.85% বিকাশ' },
  ],
} as const;
