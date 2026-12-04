import React from 'react'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
}

const variantClass: Record<Variant, string> = {
  primary: 'bg-violet hover:bg-violet-300 text-midnight',
  secondary: 'border border-line bg-surface2 hover:bg-line text-slate-100',
  danger: 'bg-fail hover:bg-red-300 text-midnight',
  ghost: 'bg-transparent hover:bg-surface2 text-slate-300',
}

const sizeClass: Record<Size, string> = {
  sm: 'px-2 py-1 text-xs',
  md: 'px-3 py-1.5 text-sm',
  lg: 'px-4 py-2 text-base',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={[
        'rounded-lg font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet focus-visible:ring-offset-2 focus-visible:ring-offset-midnight',
        variantClass[variant],
        sizeClass[size],
        disabled || loading ? 'opacity-50 cursor-not-allowed' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {loading ? <span className="animate-spin mr-1">⟳</span> : null}
      {children}
    </button>
  )
}
