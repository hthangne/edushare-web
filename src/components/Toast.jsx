import React from 'react';
import { useApp } from '../context/AppContext';
import { CheckCircle2, Info } from 'lucide-react';

export default function Toast() {
  const { toast } = useApp();
  if (!toast) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[60] animate-scale-in">
      <div className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#0F172A] text-white text-[13.5px] font-medium shadow-2xl border border-slate-700/60 max-w-sm">
        {toast.type === 'success' ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        ) : (
          <Info className="w-4 h-4 text-blue-400 shrink-0" />
        )}
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
