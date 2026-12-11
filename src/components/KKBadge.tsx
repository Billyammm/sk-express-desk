import { Sparkles } from 'lucide-react';

export default function KKBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-sm font-semibold text-emerald-800">
      <Sparkles className="size-3.5" aria-hidden /> KK Member (15–30)
    </span>
  );
}
