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
}

export function Button(props: ButtonProps) {
  return (
    <button className={`${colors[props.color]} border-3 border-black px-4 py-2 shadow-pixel hover:bg-black hover:text-white active:shadow-none font-pixel font-semibold text-lg/6`}>
      {props.icon}
      {props.text}
    </button>
  )
}
