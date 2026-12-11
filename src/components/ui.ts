// Shared Tailwind class strings so every page looks the same.

export const card = 'rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200';

export const inputClass =
  'mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/30 focus:outline-none';

export const chip = (on: boolean) =>
  `min-h-11 rounded-full px-4 py-2 text-base font-medium transition-colors ${
    on ? 'bg-navy-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
  }`;
