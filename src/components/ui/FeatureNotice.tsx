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

/** A short explanatory dialog for settings that need additional context. */
export function FeatureNotice({
  open,
  onClose,
  title,
  description,
  details,
  badge = 'Current availability',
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
        <Badge tone="neutral">
          {badge}
        </Badge>
        {details && details.length > 0 && (
          <ul className="feature-notice__list">
            {details.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
      </div>
    </ResponsiveDialog>
  )
}
