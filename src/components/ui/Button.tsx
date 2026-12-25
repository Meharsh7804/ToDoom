import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'

export type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost'
export type ButtonSize = 'sm' | 'md' | 'lg'

interface ButtonStyleProps {
  variant?: ButtonVariant
  size?: ButtonSize
  fullWidth?: boolean
  iconLeft?: ReactNode
  iconRight?: ReactNode
  children: ReactNode
}

function buttonClassName(variant: ButtonVariant, size: ButtonSize, fullWidth: boolean, className?: string) {
  return ['btn', `btn--${variant}`, `btn--${size}`, fullWidth ? 'btn--full' : '', className ?? '']
    .filter(Boolean)
    .join(' ')
}

function ButtonContent({ iconLeft, iconRight, children }: Pick<ButtonStyleProps, 'iconLeft' | 'iconRight' | 'children'>) {
  return (
    <>
      {iconLeft && (
        <span className="btn__icon" aria-hidden="true">
          {iconLeft}
        </span>
      )}
      <span className="btn__label">{children}</span>
      {iconRight && (
        <span className="btn__icon" aria-hidden="true">
          {iconRight}
        </span>
      )}
    </>
  )
}

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  iconLeft,
  iconRight,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonStyleProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'> & { className?: string }) {
  return (
    <button type={type} className={buttonClassName(variant, size, fullWidth, className)} {...rest}>
      <ButtonContent iconLeft={iconLeft} iconRight={iconRight}>
        {children}
      </ButtonContent>
    </button>
  )
}

type ButtonLinkProps = ButtonStyleProps &
  Omit<LinkProps, 'children' | 'className'> & { className?: string }

/** Router-aware button for navigation actions; shares styling with Button. */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  iconLeft,
  iconRight,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link className={buttonClassName(variant, size, fullWidth, className)} {...rest}>
      <ButtonContent iconLeft={iconLeft} iconRight={iconRight}>
        {children}
      </ButtonContent>
    </Link>
  )
}
