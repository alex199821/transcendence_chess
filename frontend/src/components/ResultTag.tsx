import { useTranslation } from 'react-i18next'

// Colour of each result. The text is in the translations, under `result.<name>`.
const results = {
  win: 'bg-green-500',
  loss: 'bg-orange-500',
  draw: 'bg-white',
  live: 'bg-blue-400',
}

export type Result = keyof typeof results

type ResultTagProps = {
  result: Result
}

export function ResultTag(props: ResultTagProps) {
  const { t } = useTranslation()
  return (
    <span className={`${results[props.result]} inline-block border-2 border-black px-2 font-pixel text-sm`}>
      {t(`result.${props.result}`)}
    </span>
  )
}
