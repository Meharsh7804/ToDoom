import { Button } from './Button'
import { ResponsiveDialog } from './ResponsiveDialog'

interface ConfirmSheetProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  onClose: () => void
  onConfirm: () => void
}

/** Short confirmation sheet for destructive actions (replaces native confirms). */
export function ConfirmSheet({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onClose,
  onConfirm,
}: ConfirmSheetProps) {
  return (
    <ResponsiveDialog
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>{cancelLabel}</Button>
          <Button
            variant="primary"
            className={destructive ? 'btn--danger' : undefined}
            onClick={() => { onConfirm(); onClose() }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="confirm-sheet__message">{message}</p>
    </ResponsiveDialog>
  )
}
