import { useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { IconButton } from './IconButton'
import { usePresence } from '../../hooks/usePresence'
import { useDialogA11y } from '../../hooks/useDialogA11y'
import type { DialogProps } from './Modal'

/** Bottom-anchored sheet used on mobile for themes, notices and previews. */
export function BottomSheet({ open, onClose, title, description, children, footer }: DialogProps) {
  const { mounted, state } = usePresence(open, 260)
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useDialogA11y({ active: open && mounted, onClose, panelRef })

  if (!mounted) return null

  return createPortal(
    <div className="dialog-root dialog-root--sheet" data-state={state}>
      <div className="dialog-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className="dialog-panel sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
      >
        <div className="sheet-handle" aria-hidden="true" />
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
          <IconButton label="Close sheet" icon={<X size={18} />} variant="ghost" size="sm" onClick={onClose} />
        </header>
        <div className="dialog-body">{children}</div>
        {footer && <footer className="dialog-footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}
