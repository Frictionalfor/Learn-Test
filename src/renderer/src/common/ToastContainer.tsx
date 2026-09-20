import React from 'react'
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react'
import { useToastStore, type ToastType } from '../core/toastStore'

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useToastStore()

  if (toasts.length === 0) return null

  const getIcon = (type: ToastType) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
      case 'error':
        return <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
      case 'info':
      default:
        return <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
    }
  }

  const getBorderColor = (type: ToastType) => {
    switch (type) {
      case 'success':
        return 'border-emerald-500/30'
      case 'warning':
        return 'border-amber-500/30'
      case 'error':
        return 'border-rose-500/30'
      case 'info':
      default:
        return 'border-stone-200 dark:border-stone-800'
    }
  }

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.type === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-md bg-white/95 dark:bg-stone-900/95 backdrop-blur-md shadow-lg shadow-black/10 border ${getBorderColor(
            toast.type
          )} animate-in fade-in slide-in-from-bottom-3 duration-200`}
        >
          <div className="mt-0.5">{getIcon(toast.type)}</div>
          <div className="flex-1 min-w-0">
            {toast.title && (
              <h5 className="text-xs font-semibold text-stone-900 dark:text-stone-100 mb-0.5">
                {toast.title}
              </h5>
            )}
            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed break-words">
              {toast.message}
            </p>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick()
                  dismissToast(toast.id)
                }}
                className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400 hover:underline"
              >
                {toast.action.label}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss notification"
            className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 p-1 rounded-md transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  )
}
