import { pieceImage } from '../chess/pieceImages'
import { Avatar } from './Avatar'

type PlayerCardProps = {
  username: string
  elo: number
  side: 'white' | 'black'
  toMove: boolean
}

export function PlayerCard(props: PlayerCardProps) {
  return (
    <div
      className={`${props.toMove ? 'bg-yellow-400' : 'bg-white'} flex items-center gap-3 border-3 border-black px-3 py-2`}
    >
      <Avatar username={props.username} size="m" status="in-game" />
      <div className="flex-1">
        <p className="font-pixel font-semibold">{props.username}</p>
        <p className="flex items-center gap-1 text-sm">
          <img src={pieceImage(props.side, 'king')} alt={props.side} className="size-4" />
          Elo {props.elo}
        </p>
      </div>
      {props.toMove && <span className="bg-black px-2 py-1 font-pixel text-sm text-white">To move</span>}
    </div>
  )
}
