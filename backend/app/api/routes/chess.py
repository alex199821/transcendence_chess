from typing import Annotated

import chess
from fastapi import APIRouter, Depends, HTTPException, status

from app.api.helpers import get_current_user
from app.live_games import ending_of, legal_move
from app.schemas import ChessMoveRequest, ChessMoveResponse, UserMe

router = APIRouter(prefix="/api/chess", tags=["chess"])


@router.post("/move")
async def apply_move(
    body: ChessMoveRequest,
    me: Annotated[UserMe, Depends(get_current_user)],
) -> ChessMoveResponse:
    try:
        board = chess.Board(body.fen)
    except ValueError:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "invalid_fen")
    move = legal_move(board, body.uci)
    if move is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "illegal_move")
    board.push(move)
    ending = ending_of(board)
    result, termination = ending if ending else (None, None)
    return ChessMoveResponse(
        fen=board.fen(),
        turn="white" if board.turn == chess.WHITE else "black",
        check=board.is_check(),
        result=result,
        termination=termination,
    )