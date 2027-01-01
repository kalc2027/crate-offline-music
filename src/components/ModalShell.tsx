import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
  maxWidth?: string
}

export function ModalShell({ open, onClose, title, subtitle, children, maxWidth = 'max-w-2xl' }: Props) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose() }
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-black/75" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={e => e.stopPropagation()}
        className={`modal-enter w-full ${maxWidth} max-h-[92dvh] overflow-y-auto bg-[#191c1a] border border-[#343b36] rounded-t-xl sm:rounded-md shadow-2xl`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 bg-[#191c1a] border-b border-[#2e3330] px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl sm:text-3xl uppercase tracking-wide leading-tight text-[#eef3ef]">{title}</h2>
            {subtitle && <p className="text-sm text-[#a4aea7] mt-1">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="shrink-0 w-11 h-11 flex items-center justify-center bg-[#242825] hover:bg-[#303632] border border-[#383f3a] rounded cursor-pointer transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  )
}
