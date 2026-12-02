import chess

class ChessGame:
    def __init__(self) -> None:
        self.board = chess.Board()
        self.resigned_by = None
        self.draw_agreed = False

    def reset(self) -> None:
        self.board = chess.Board()
        self.resigned_by = None
        self.draw_agreed = False

    def resign(self) -> bool:
        if self.resigned_by is not None:
            return False
        if self.draw_agreed:
            return False
        if self.board.outcome() is not None:
            return False
        self.resigned_by = self.board.turn
        return True

    def legal_moves_from(self, square: str) -> dict:
        sq = chess.parse_square(square)
        to_squares = []
        promotions = []
        for m in self.board.legal_moves:
            if m.from_square != sq:
                continue
            name = chess.square_name(m.to_square)
            if m.promotion is not None:
                if name not in promotions:
                    promotions.append(name)
            elif name not in to_squares:
                to_squares.append(name)
        for name in promotions:
            to_squares.append(name)
        return {"to": to_squares, "promotions": promotions}

    def apply_move(self, from_sq: str, to_sq: str, promotion: str | None = None) -> bool:
        if self.resigned_by is not None or self.draw_agreed:
            return False
        promo = chess.Piece.from_symbol(promotion.upper()).piece_type if promotion else None
        move = chess.Move(
            chess.parse_square(from_sq),
            chess.parse_square(to_sq),
            promotion=promo,
        )
        if move not in self.board.legal_moves:
            return False
        self.board.push(move)
        return True

    def fen(self) -> str:
        return self.board.fen()

    def status(self) -> str:
        if self.resigned_by is not None:
            return "resigned"
        if self.draw_agreed:
            return "draw_agreed"
        outcome = self.board.outcome()
        if outcome is not None:
            return outcome.termination.name.lower()
        if self.board.can_claim_fifty_moves():
            return "fifty_moves_claimable"
        if self.board.can_claim_threefold_repetition():
            return "threefold_claimable"
        if self.board.is_check():
            return "check"
        return "ok"

    def turn(self) -> str:
        return "white" if self.board.turn == chess.WHITE else "black"