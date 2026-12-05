type SquareProps = {
  isLight: boolean
  name: string // e.g. "e4"
}

export default function Square({ isLight, name }: SquareProps) {
  return (
    <div
      title={name}
      className={`aspect-square ${isLight ? 'bg-amber-100' : 'bg-amber-800'}`}
    />
  )
}