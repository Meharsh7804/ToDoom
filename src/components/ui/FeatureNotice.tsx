import { Sparkles } from 'lucide-react'
import { ResponsiveDialog } from './ResponsiveDialog'
import { Badge } from './Badge'
import { Button } from './Button'

interface FeatureNoticeProps {
  open: boolean
  onClose: () => void
  title: string
  description: string
  details?: readonly string[]
  badge?: string
}

/**
 * Honest placeholder dialog for controls that are intentionally UI-only in Phase 0.
 * Tells the user exactly what the control will do in a later phase instead of
 * pretending to save data.
 */
export function FeatureNotice({
  open,
  onClose,
  title,
  description,
  details,
  badge = 'Coming in Phase 1',
}: FeatureNoticeProps) {
  return (
    <ResponsiveDialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <Button variant="primary" onClick={onClose}>
          Got it
        </Button>
      }
    >
      <div className="feature-notice">
        <Badge tone="accent" icon={<Sparkles size={12} />}>
          {badge}
        </Badge>
        {details && details.length > 0 && (
          <ul className="feature-notice__list">
            {details.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
        <p className="feature-notice__note">
          Phase 0 is ToDoom’s visual foundation. Nothing you tap here is saved or sent anywhere yet.
        </p>
      </div>
    </ResponsiveDialog>
  )
}
