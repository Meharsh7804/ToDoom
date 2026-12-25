import { useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { IconButton } from './IconButton'
import { usePresence } from '../../hooks/usePresence'
import { useDialogA11y } from '../../hooks/useDialogA11y'

export interface DialogProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
}

/** Centred modal dialog with focus trap, Escape close and exit transition. */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: DialogProps) {
  const { mounted, state } = usePresence(open, 220)
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useDialogA11y({ active: open && mounted, onClose, panelRef })

  if (!mounted) return null

  return createPortal(
    <div className="dialog-root dialog-root--modal" data-state={state}>
      <div className="dialog-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className={`dialog-panel modal-panel modal-panel--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
      >
        <header className="dialog-header">
          <div className="dialog-header__text">
            <h2 id={titleId} className="dialog-title">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="dialog-description">
                {description}
              </p>
            )}
          </div>
          <IconButton label="Close dialog" icon={<X size={18} />} variant="ghost" size="sm" onClick={onClose} />
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer className="dialog-footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}
