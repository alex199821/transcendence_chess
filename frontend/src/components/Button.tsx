import type { ReactNode } from 'react'
import { icons, type IconName } from './icons'

// Background colour of each variant, as in Figma ("10 reusable components" page).
const variants = {
  primary: 'bg-yellow-400',
  secondary: 'bg-white',
  social: 'bg-pink-300',
  danger: 'bg-orange-500',
}

type ButtonVariant = keyof typeof variants

type ButtonProps = {
  variant: ButtonVariant
  icon?: IconName
  disabled?: boolean
  onClick?: () => void
  type?: 'button' | 'submit'
  fullWidth?: boolean
  children: ReactNode
}

export function Button(props: ButtonProps) {
  const Icon = props.icon ? icons[props.icon] : undefined

  return (
    <button
      type={props.type ?? 'button'}
      disabled={props.disabled}
      onClick={props.onClick}
      className={`${variants[props.variant]} ${props.fullWidth ? 'w-full justify-center' : ''} flex items-center gap-2 border-3 border-black px-4 py-2 font-pixel text-lg/6 font-semibold shadow-pixel
        hover:bg-black hover:text-white active:shadow-none
        focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-400
        disabled:pointer-events-none disabled:bg-gray-300 disabled:text-gray-600 disabled:shadow-none`}
    >
      {Icon && <Icon />}
      {props.children}
    </button>
  )
}
