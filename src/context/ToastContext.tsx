import { createContext, useCallback, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'

interface ToastItem {
  id: number
  message: string
  tone: 'ok' | 'err' | 'info'
}

interface ToastCtx {
  pushToast: (message: string, tone?: 'ok' | 'err' | 'info') => void
}

const Ctx = createContext<ToastCtx | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: number) => {
    setItems(prev => prev.filter(i => i.id !== id))
  }, [])

  const pushToast = useCallback((message: string, tone: 'ok' | 'err' | 'info' = 'ok') => {
    const id = Date.now() + Math.floor(Math.random() * 1000)
    setItems(prev => [...prev.slice(-3), { id, message, tone }])
    window.setTimeout(() => dismiss(id), 4200)
  }, [dismiss])

  return (
    <Ctx.Provider value={{ pushToast }}>
      {children}
      <div className="fixed right-4 left-4 sm:left-auto sm:w-96 z-[70] flex flex-col gap-2 pointer-events-none" style={{ bottom: 'calc(10.5rem + env(safe-area-inset-bottom))' }} aria-live="polite">
        {items.map(t => (
          <div key={t.id} className="pointer-events-auto flex items-start gap-3 bg-[#1d221f] border border-[#343b36] text-[#eef3ef] px-4 py-3 shadow-2xl text-sm font-medium" role="status">
            {t.tone === 'ok' && <CheckCircle2 className="w-5 h-5 shrink-0 text-[#00ff66]" aria-hidden="true" />}
            {t.tone === 'err' && <AlertCircle className="w-5 h-5 shrink-0 text-[#ff6138]" aria-hidden="true" />}
            {t.tone === 'info' && <Info className="w-5 h-5 shrink-0 text-[#8fceee]" aria-hidden="true" />}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="p-1 -m-1 min-w-[32px] min-h-[32px] flex items-center justify-center text-[#a5b0a9] hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export function useToast(): ToastCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useToast must be used within ToastProvider')
  return v
}
