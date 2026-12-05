// Colour and text of each result.
const results = {
  win: { className: 'bg-green-500', text: 'Win' },
  loss: { className: 'bg-orange-500', text: 'Loss' },
  draw: { className: 'bg-white', text: 'Draw' },
  live: { className: 'bg-blue-400', text: 'Live' },
}

export type Result = keyof typeof results

type ResultTagProps = {
  result: Result
}

export function ResultTag(props: ResultTagProps) {
  const result = results[props.result]
  return (
    <span className={`${result.className} inline-block border-2 border-black px-2 font-pixel text-sm`}>
      {result.text}
    </span>
  )
}
