import type { ReactNode } from 'react'

const colors = {
  yellow: 'bg-yellow-400',
  pink: 'bg-pink-300',
  white: 'bg-white',
  orange: 'bg-orange-500',
}

type ButtonColor = keyof typeof colors

type ButtonProps = {
  text: string
  color: ButtonColor
  icon?: ReactNode
  disabled?: boolean
}

export function Button(props: ButtonProps) {
  return (
    <button
      disabled={props.disabled}
      className={`${colors[props.color]} flex items-center gap-2 border-3 border-black px-4 py-2 font-pixel text-lg/6 font-semibold shadow-pixel
        hover:bg-black hover:text-white active:shadow-none
        focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-400
        disabled:pointer-events-none disabled:bg-gray-300 disabled:text-gray-600 disabled:shadow-none`}
    >
      {props.icon}
      {props.text}
    </button>
  )
}
