import type { ReactNode } from 'react'

type PanelProps = {
  title: string
  children: ReactNode
  flush?: boolean // no padding around the content, e.g. for a table whose rows have their own
  fill?: boolean // as tall as its parent, e.g. two panels side by side with the same height
}

export function Panel(props: PanelProps) {
  return (
    <section className={`${props.fill ? 'h-full' : ''} border-3 border-black bg-white`}>
      <h2 className="bg-black px-4 py-2 font-pixel text-xl/7 font-semibold text-white">{props.title}</h2>
      <div className={props.flush ? '' : 'p-4'}>{props.children}</div>
    </section>
  )
}
