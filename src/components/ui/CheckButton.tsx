import { Check } from 'lucide-react'

interface CheckButtonProps {
  checked: boolean
  onChange: () => void
  /** Accessible name describing the action, e.g. "Mark Morning stretch as done". */
  label: string
  size?: 'sm' | 'md'
  className?: string
}

/** Checkbox-style toggle used by habit cards and task cards. */
export function CheckButton({ checked, onChange, label, size = 'md', className }: CheckButtonProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className={['check-btn', `check-btn--${size}`, className ?? ''].filter(Boolean).join(' ')}
      onClick={onChange}
    >
      <Check className="check-btn__icon" strokeWidth={3.2} aria-hidden="true" />
    </button>
  )
}
