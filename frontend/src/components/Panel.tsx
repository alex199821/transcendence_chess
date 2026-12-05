import type { ReactNode } from 'react'

type PanelProps = {
  title: string
  children: ReactNode
}

export function Panel(props: PanelProps) {
  return (
    <section className="border-3 border-black bg-white">
      <h2 className="bg-black px-4 py-2 font-pixel font-semibold text-white">{props.title}</h2>
      <div className="p-4">{props.children}</div>
    </section>
  )
}
