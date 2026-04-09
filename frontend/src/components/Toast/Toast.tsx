import React, { useEffect } from 'react';

export interface ToastItem {
  id: number;
  message: string;
  type: 'error' | 'success' | 'info';
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}

const icons = {
  error: 'ri-error-warning-line',
  success: 'ri-checkbox-circle-line',
  info: 'ri-information-line',
};

const colors = {
  error: { bar: 'bg-red-500', icon: 'text-red-400', text: 'text-red-100' },
  success: { bar: 'bg-green-500', icon: 'text-green-400', text: 'text-green-100' },
  info: { bar: 'bg-[#6680FF]', icon: 'text-[#6680FF]', text: 'text-white/80' },
};

const Toast: React.FC<{ toast: ToastItem; onDismiss: (id: number) => void }> = ({ toast, onDismiss }) => {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), 4000);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const c = colors[toast.type];

  return (
    <div className="flex items-start gap-3 bg-[#1A1A1A] border border-white/10 rounded-xl px-4 py-3 shadow-xl animate-slide-up w-[320px] relative overflow-hidden">
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${c.bar}`} />
      <i className={`${icons[toast.type]} text-base mt-0.5 shrink-0 ${c.icon}`} />
      <span className={`text-xs leading-relaxed flex-1 ${c.text}`}>{toast.message}</span>
      <button
        onClick={() => onDismiss(toast.id)}
        className="text-[#666666] hover:text-white transition-colors shrink-0 mt-0.5"
      >
        <i className="ri-close-line text-sm" />
      </button>
    </div>
  );
};

const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2">
      {toasts.map(t => (
        <Toast key={t.id} toast={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
};

export default ToastContainer;
