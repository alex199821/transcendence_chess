import { RainbowText } from './RainbowText'
// Big title and one line of explanation at the top of a page (Leaderboard, Friends, …).
type PageHeadProps = {
  title: string
  subtitle?: string
}

export function PageHead(props: PageHeadProps) {
  return (
    <div className="flex flex-col gap-2">
      <h1 className="font-heading text-2xl/8 break-words hyphens-auto md:text-[40px]/12"><RainbowText text={props.title} /></h1>
      {props.subtitle && <p className="text-gray-600">{props.subtitle}</p>}
    </div>
  )
}
