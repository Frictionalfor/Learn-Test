import { create } from 'zustand'

export type ToastType = 'info' | 'success' | 'warning' | 'error'

export interface ToastMessage {
  id: string
  title?: string
  message: string
  type: ToastType
  durationMs?: number
  action?: {
    label: string
    onClick: () => void
  }
}

interface ToastState {
  toasts: ToastMessage[]
  addToast: (toast: Omit<ToastMessage, 'id'>) => string
  dismissToast: (id: string) => void
  clearAll: () => void
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],

  addToast: (toast) => {
    const id = Math.random().toString(36).substring(2, 9)
    const duration = toast.durationMs ?? 4000

    set((state) => ({
      toasts: [...state.toasts.slice(-4), { ...toast, id }]
    }))

    if (duration > 0) {
      setTimeout(() => {
        get().dismissToast(id)
      }, duration)
    }

    return id
  },

  dismissToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id)
    }))
  },

  clearAll: () => {
    set({ toasts: [] })
  }
}))
