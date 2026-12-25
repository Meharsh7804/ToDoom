import { ResponsiveDialog } from '../ui/ResponsiveDialog'
import { ThemeSelector } from './ThemeSelector'

interface ThemeDialogProps {
  open: boolean
  onClose: () => void
}

/** Atmosphere picker opened from the mobile top bar and tablet rail. */
export function ThemeDialog({ open, onClose }: ThemeDialogProps) {
  return (
    <ResponsiveDialog
      open={open}
      onClose={onClose}
      title="Atmosphere"
      description="ToDoom follows your local time. Choose Auto, or pick the mood that fits you right now."
      size="md"
    >
      <ThemeSelector />
    </ResponsiveDialog>
  )
}
