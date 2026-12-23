import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function DetailDialog({ label, title, onClose, children }: { label: string; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    const trigger = document.activeElement
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (trigger instanceof HTMLElement && document.contains(trigger)) trigger.focus({ preventScroll: true })
    }
  }, [])

  return (
    <dialog className="detail-dialog" ref={ref} aria-labelledby={titleId} data-lenis-prevent onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="detail-sheet">
        <div className="detail-top">
          <p className="eyebrow"><span className="eyebrow-line" />{label}</p>
          <button type="button" className="icon-button" aria-label="Close details" onClick={onClose}><X size={20} /></button>
        </div>
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </dialog>
  )
}
