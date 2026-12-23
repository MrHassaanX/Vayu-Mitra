import type { ReactNode } from 'react'

export function SectionHeading({ id, label, title, copy, action }: { id: string; label: string; title: string; copy?: string; action?: ReactNode }) {
  return (
    <div className="section-heading">
      <div>
        <p className="eyebrow"><span className="eyebrow-line" />{label}</p>
        <h2 id={id}>{title}</h2>
        {copy && <p className="section-description">{copy}</p>}
      </div>
      {action && <div className="section-action">{action}</div>}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty-state"><strong>{title}</strong>{children && <p>{children}</p>}</div>
}
