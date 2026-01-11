// ========== GLOBAL VARIABLES ==========
const boardEl = document.getElementById("board");
const turnEl = document.getElementById("turn");
const wTimerEl = document.getElementById("whiteTimer");
const bTimerEl = document.getElementById("blackTimer");
const statusEl = document.getElementById("status");
const whitePointsEl = document.getElementById("whitePoints");
const blackPointsEl = document.getElementById("blackPoints");

let board, turn, selected, moves, mode;
let wTime = 300, bTime = 300, timerInt;
let moveHistory = [];
let enPassantTarget = null;
let castlingRights = {
    white: { king: true, queen: true },
    black: { king: true, queen: true }
};
let promotionPending = null;
let aiThinking = false;
let whitePoints = 0;
let blackPoints = 0;
let gameOver = false;

const icons = {
    r:"♜", n:"♞", b:"♝", q:"♛", k:"♚", p:"♟",
    R:"♖", N:"♘", B:"♗", Q:"♕", K:"♔", P:"♙"
};

const pieceValues = {
    'p': 1, 'n': 3, 'b': 3, 'r': 5, 'q': 9, 'k': 0,
    'P': 1, 'N': 3, 'B': 3, 'R': 5, 'Q': 9, 'K': 0
};

// ========== GAME FUNCTIONS ==========
function startGame(m) {
    mode = m;
    document.getElementById("startScreen").style.display = "none";
    document.getElementById("game").style.display = "flex";
    resetGame();
}

function goToStartScreen() {
    clearInterval(timerInt);
    document.getElementById("game").style.display = "none";
    document.getElementById("startScreen").style.display = "block";
    gameOver = true;
}

function resetGame() {
    board = [
        "rnbqkbnr",
        "pppppppp",
        "........",
        "........",
        "........",
        "........",
        "PPPPPPPP",
        "RNBQKBNR"
    ];
    turn = "white";
    selected = null;
    moves = [];
    wTime = bTime = 300;
    moveHistory = [];
    enPassantTarget = null;
    castlingRights = {
        white: { king: true, queen: true },
        black: { king: true, queen: true }
    };
    promotionPending = null;
    aiThinking = false;
    whitePoints = 0;
    blackPoints = 0;
    gameOver = false;
    
    clearInterval(timerInt);
    timerInt = setInterval(runTimer, 1000);
    updateTimers();
    updatePoints();
    updateStatus();
    draw();
}

function runTimer() {
    if (gameOver) return;
    if (turn === "white") wTime--;
    else bTime--;
    
    if (wTime <= 0) {
        clearInterval(timerInt);
        gameOver = true;
        statusEl.textContent = "Time out! Black wins! 🏆";
        blackPoints += 5;
        updatePoints();
    } else if (bTime <= 0) {
        clearInterval(timerInt);
        gameOver = true;
        statusEl.textContent = "Time out! White wins! 🏆";
        whitePoints += 5;
        updatePoints();
    }
    updateTimers();
}

function updateTimers() {
    wTimerEl.textContent = `White: ${formatTime(wTime)}`;
    bTimerEl.textContent = `Black: ${formatTime(bTime)}`;
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function updatePoints() {
    whitePointsEl.textContent = whitePoints;
    blackPointsEl.textContent = blackPoints;
}

// ========== DRAW BOARD ==========
function draw() {
    boardEl.innerHTML = "";
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const cell = document.createElement("div");
            cell.className = `cell ${(r + c) % 2 ? "dark" : "light"}`;
            const p = board[r][c];
            
            if (p !== ".") {
                cell.textContent = icons[p];
                cell.classList.add(p === p.toUpperCase() ? "white-piece" : "black-piece");
            }
            
            if (selected && selected.r === r && selected.c === c) {
                cell.classList.add("selected");
            }
            
            moves.forEach(m => {
                if (m.r === r && m.c === c) {
                    if (board[r][c] === ".") {
                        cell.classList.add("move");
                    } else {
                        cell.classList.add("capture");
                    }
                }
            });
            
            cell.onclick = () => clickCell(r, c);
            boardEl.appendChild(cell);
        }
    }
    
    turnEl.textContent = `Turn: ${turn.charAt(0).toUpperCase() + turn.slice(1)}`;
    document.getElementById("undoBtn").style.display = moveHistory.length > 0 ? "block" : "none";
    
    if (mode === 'ai' && turn === 'black' && !aiThinking && !promotionPending && !gameOver) {
        setTimeout(makeAIMove, 600);
    }
}

function clickCell(r, c) {
    if (gameOver || promotionPending || aiThinking) return;
    if (mode === 'ai' && turn === 'black') return;
    
    if (selected) {
        const move = moves.find(m => m.r === r && m.c === c);
        if (move) {
            makeMove(selected.r, selected.c, r, c, move.promotion);
            return;
        }
    }
    
    const p = board[r][c];
    if (p === ".") return;
    const isWhite = p === p.toUpperCase();
    if ((turn === "white" && !isWhite) || (turn === "black" && isWhite)) return;
    
    selected = { r, c };
    moves = getValidMoves(r, c);
    draw();
}

// ========== MOVE LOGIC ==========
function getValidMoves(r, c) {
    const piece = board[r][c];
    const moves = getPieceMoves(piece, r, c);
    return moves.filter(move => isMoveLegal(r, c, move.r, move.c));
}

function getPieceMoves(piece, r, c) {
    const moves = [];
    const isWhite = piece === piece.toUpperCase();
    const enemy = (sq) => sq !== "." && ((piece === piece.toUpperCase()) !== (sq === sq.toUpperCase()));
    
    const addMove = (nr, nc, flags = {}) => {
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            moves.push({ r: nr, c: nc, ...flags });
        }
    };
    
    // PAWN
    if (piece === "P") {
        if (board[r-1][c] === ".") {
            addMove(r-1, c);
            if (r === 6 && board[r-2][c] === ".") {
                addMove(r-2, c, { enPassant: true });
            }
        }
        if (c > 0 && enemy(board[r-1][c-1])) addMove(r-1, c-1);
        if (c < 7 && enemy(board[r-1][c+1])) addMove(r-1, c+1);
        if (enPassantTarget && r === 3) {
            if (enPassantTarget.c === c-1) addMove(2, c-1, { enPassant: true });
            if (enPassantTarget.c === c+1) addMove(2, c+1, { enPassant: true });
        }
    }
    
    if (piece === "p") {
        if (board[r+1][c] === ".") {
            addMove(r+1, c);
            if (r === 1 && board[r+2][c] === ".") {
                addMove(r+2, c, { enPassant: true });
            }
        }
        if (c > 0 && enemy(board[r+1][c-1])) addMove(r+1, c-1);
        if (c < 7 && enemy(board[r+1][c+1])) addMove(r+1, c+1);
        if (enPassantTarget && r === 4) {
            if (enPassantTarget.c === c-1) addMove(5, c-1, { enPassant: true });
            if (enPassantTarget.c === c+1) addMove(5, c+1, { enPassant: true });
        }
    }
    
    // KNIGHT
    if ("Nn".includes(piece)) {
        const knightMoves = [[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]];
        knightMoves.forEach(([dr, dc]) => {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                if (board[nr][nc] === "." || enemy(board[nr][nc])) {
                    addMove(nr, nc);
                }
            }
        });
    }
    
    // SLIDING PIECES
    const slide = (directions) => {
        directions.forEach(([dr, dc]) => {
            let nr = r + dr;
            let nc = c + dc;
            while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                if (board[nr][nc] === ".") {
                    addMove(nr, nc);
                } else {
                    if (enemy(board[nr][nc])) {
                        addMove(nr, nc);
                    }
                    break;
                }
                nr += dr;
                nc += dc;
            }
        });
    };
    
    if ("Rr".includes(piece)) slide([[1,0],[-1,0],[0,1],[0,-1]]);
    if ("Bb".includes(piece)) slide([[1,1],[1,-1],[-1,1],[-1,-1]]);
    if ("Qq".includes(piece)) slide([[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]);
    
    // KING
    if ("Kk".includes(piece)) {
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                    if (board[nr][nc] === "." || enemy(board[nr][nc])) {
                        addMove(nr, nc);
                    }
                }
            }
        }
        
        // CASTLING
        const color = isWhite ? "white" : "black";
        if (canCastle(color, "king")) {
            if (isWhite && board[7][5] === "." && board[7][6] === ".") {
                addMove(7, 6, { castle: "king" });
            }
            if (!isWhite && board[0][5] === "." && board[0][6] === ".") {
                addMove(0, 6, { castle: "king" });
            }
        }
        
        if (canCastle(color, "queen")) {
            if (isWhite && board[7][3] === "." && board[7][2] === "." && board[7][1] === ".") {
                addMove(7, 2, { castle: "queen" });
            }
            if (!isWhite && board[0][3] === "." && board[0][2] === "." && board[0][1] === ".") {
                addMove(0, 2, { castle: "queen" });
            }
        }
    }
    
    return moves;
}

function isMoveLegal(fromR, fromC, toR, toC) {
    const piece = board[fromR][fromC];
    const isWhite = piece === piece.toUpperCase();
    
    const tempBoard = board.map(row => row.split(''));
    tempBoard[toR][toC] = piece;
    tempBoard[fromR][fromC] = ".";
    const tempBoardStr = tempBoard.map(row => row.join(''));
    
    const kingPiece = isWhite ? "K" : "k";
    let kingR = -1, kingC = -1;
    
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (tempBoardStr[r][c] === kingPiece) {
                kingR = r;
                kingC = c;
                break;
            }
        }
        if (kingR !== -1) break;
    }
    
    const attackerColor = isWhite ? "black" : "white";
    return !isSquareAttacked(kingR, kingC, attackerColor, tempBoardStr);
}

function isSquareAttacked(r, c, byColor, customBoard = null) {
    const b = customBoard || board;
    const isWhiteAttacker = byColor === "white";
    
    // PAWN
    const pawnDir = isWhiteAttacker ? -1 : 1;
    if (r + pawnDir >= 0 && r + pawnDir < 8) {
        if (c > 0 && b[r + pawnDir][c - 1] === (isWhiteAttacker ? "P" : "p")) return true;
        if (c < 7 && b[r + pawnDir][c + 1] === (isWhiteAttacker ? "P" : "p")) return true;
    }
    
    // KNIGHT
    const knightMoves = [[2,1],[2,-1],[-2,1],[-2,-1],[1,2],[1,-2],[-1,2],[-1,-2]];
    for (const [dr, dc] of knightMoves) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            if (b[nr][nc] === (isWhiteAttacker ? "N" : "n")) return true;
        }
    }
    
    // KING
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                if (b[nr][nc] === (isWhiteAttacker ? "K" : "k")) return true;
            }
        }
    }
    
    // SLIDING PIECES
    const checkDirection = (dr, dc, pieces) => {
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = b[nr][nc];
            if (p !== ".") {
                const pType = p.toLowerCase();
                if (pieces.includes(pType)) {
                    const pIsWhite = p === p.toUpperCase();
                    if (pIsWhite === isWhiteAttacker) return true;
                }
                break;
            }
            nr += dr;
            nc += dc;
        }
        return false;
    };
    
    if (checkDirection(1, 0, ["r", "q"]) || checkDirection(-1, 0, ["r", "q"]) ||
        checkDirection(0, 1, ["r", "q"]) || checkDirection(0, -1, ["r", "q"])) return true;
    
    if (checkDirection(1, 1, ["b", "q"]) || checkDirection(1, -1, ["b", "q"]) ||
        checkDirection(-1, 1, ["b", "q"]) || checkDirection(-1, -1, ["b", "q"])) return true;
    
    return false;
}

function canCastle(color, side) {
    if (!castlingRights[color][side]) return false;
    const isWhite = color === "white";
    const backRank = isWhite ? 7 : 0;
    
    if (side === "king") {
        for (let c = 5; c <= 6; c++) {
            if (board[backRank][c] !== ".") return false;
        }
    } else {
        for (let c = 1; c <= 3; c++) {
            if (board[backRank][c] !== ".") return false;
        }
    }
    
    const kingR = backRank;
    const kingC = 4;
    if (isSquareAttacked(kingR, kingC, isWhite ? "black" : "white")) return false;
    
    return true;
}

// ========== MOVE EXECUTION ==========
function makeMove(fromR, fromC, toR, toC, promotionPiece = null) {
    const piece = board[fromR][fromC];
    const isWhite = piece === piece.toUpperCase();
    const capturedPiece = board[toR][toC];
    
    if (capturedPiece !== ".") {
        const capturedValue = pieceValues[capturedPiece] || 0;
        if (isWhite) whitePoints += capturedValue;
        else blackPoints += capturedValue;
        updatePoints();
    }
    
    const move = {
        from: { r: fromR, c: fromC },
        to: { r: toR, c: toC },
        piece: piece,
        captured: capturedPiece,
        capturedValue: capturedPiece !== "." ? (pieceValues[capturedPiece] || 0) : 0,
        castle: null
    };
    
    // EN PASSANT
    if (piece.toLowerCase() === "p" && Math.abs(fromR - toR) === 2) {
        enPassantTarget = { r: toR, c: toC };
    } else {
        enPassantTarget = null;
    }
    
    // CASTLING
    const moveData = moves.find(m => m.r === toR && m.c === toC);
    if (moveData && moveData.castle) {
        move.castle = moveData.castle;
        if (moveData.castle === "king") {
            board[toR][5] = isWhite ? "R" : "r";
            board[toR][7] = ".";
        } else {
            board[toR][3] = isWhite ? "R" : "r";
            board[toR][0] = ".";
        }
    }
    
    // EN PASSANT CAPTURE
    if (piece.toLowerCase() === "p" && fromC !== toC && board[toR][toC] === ".") {
        const capturedPawn = isWhite ? "p" : "P";
        move.captured = capturedPawn;
        move.capturedValue = 1;
        
        if (isWhite) whitePoints += 1;
        else blackPoints += 1;
        updatePoints();
        
        board[isWhite ? toR + 1 : toR - 1][toC] = ".";
    }
    
    // CASTLING RIGHTS
    if (piece.toLowerCase() === "k") {
        castlingRights[isWhite ? "white" : "black"] = { king: false, queen: false };
    }
    if (piece.toLowerCase() === "r") {
        if (fromR === 7 && fromC === 0) castlingRights.white.queen = false;
        if (fromR === 7 && fromC === 7) castlingRights.white.king = false;
        if (fromR === 0 && fromC === 0) castlingRights.black.queen = false;
        if (fromR === 0 && fromC === 7) castlingRights.black.king = false;
    }
    
    // MAKE MOVE
    board[toR] = replaceChar(board[toR], toC, piece);
    board[fromR] = replaceChar(board[fromR], fromC, ".");
    
    // PROMOTION
    if (piece.toLowerCase() === "p" && (toR === 0 || toR === 7)) {
        if (!promotionPiece) {
            promotionPending = { r: toR, c: toC, isWhite: isWhite };
            showPromotionModal();
            moveHistory.push(move);
            return;
        } else {
            const promoPiece = isWhite ? promotionPiece : promotionPiece.toLowerCase();
            board[toR] = replaceChar(board[toR], toC, promoPiece);
        }
    }
    
    moveHistory.push(move);
    endTurn();
}

function replaceChar(str, index, char) {
    return str.substring(0, index) + char + str.substring(index + 1);
}

// ========== PROMOTION ==========
function showPromotionModal() {
    document.getElementById("promotionModal").style.display = "flex";
}

function choosePromotion(piece) {
    document.getElementById("promotionModal").style.display = "none";
    promotionPending.promotion = piece;
    makeMove(promotionPending.r, promotionPending.c, promotionPending.r, promotionPending.c, piece);
}

// ========== AI ==========
function makeAIMove() {
    if (gameOver || promotionPending || turn !== 'black' || aiThinking) return;
    
    aiThinking = true;
    statusEl.textContent = "AI thinking...";
    
    setTimeout(() => {
        const allMoves = getAllMoves('black');
        if (allMoves.length > 0) {
            const randomMove = allMoves[Math.floor(Math.random() * allMoves.length)];
            selected = { r: randomMove.from.r, c: randomMove.from.c };
            moves = getValidMoves(randomMove.from.r, randomMove.from.c);
            makeMove(randomMove.from.r, randomMove.from.c, randomMove.to.r, randomMove.to.c);
        }
        
        aiThinking = false;
        statusEl.textContent = "Game in progress";
    }, 800);
}

function getAllMoves(color) {
    const isWhite = color === "white";
    const allMoves = [];
    
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (piece !== ".") {
                const pieceIsWhite = piece === piece.toUpperCase();
                if ((isWhite && pieceIsWhite) || (!isWhite && !pieceIsWhite)) {
                    const validMoves = getValidMoves(r, c);
                    validMoves.forEach(move => {
                        allMoves.push({
                            from: { r, c },
                            to: { r: move.r, c: move.c },
                            piece: piece,
                            captured: board[move.r][move.c]
                        });
                    });
                }
            }
        }
    }
    
    return allMoves;
}

// ========== GAME STATE ==========
function kingInCheck(color) {
    const isWhite = color === "white";
    const kingPiece = isWhite ? "K" : "k";
    
    let kingR = -1, kingC = -1;
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (board[r][c] === kingPiece) {
                kingR = r;
                kingC = c;
                break;
            }
        }
        if (kingR !== -1) break;
    }
    
    if (kingR === -1) return false;
    return isSquareAttacked(kingR, kingC, isWhite ? "black" : "white");
}

function hasAnyLegalMove(color) {
    const isWhite = color === "white";
    
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c];
            if (piece !== ".") {
                const pieceIsWhite = piece === piece.toUpperCase();
                if ((isWhite && pieceIsWhite) || (!isWhite && !pieceIsWhite)) {
                    const moves = getValidMoves(r, c);
                    if (moves.length > 0) return true;
                }
            }
        }
    }
    return false;
}

function updateStatus() {
    if (gameOver) return;
    const isCheck = kingInCheck(turn);
    if (isCheck) {
        statusEl.textContent = "Check! ⚠️";
    } else {
        statusEl.textContent = "Game in progress";
    }
}

function endTurn() {
    const currentPlayer = turn;
    const nextPlayer = turn === "white" ? "black" : "white";
    
    const isCheck = kingInCheck(nextPlayer);
    const hasLegalMoves = hasAnyLegalMove(nextPlayer);
    
    turn = nextPlayer;
    selected = null;
    moves = [];
    
    if (!hasLegalMoves) {
        gameOver = true;
        clearInterval(timerInt);
        
        if (isCheck) {
            const winner = currentPlayer === "white" ? "White" : "Black";
            statusEl.textContent = `Checkmate! ${winner} wins! 🏆`;
            
            if (currentPlayer === "white") {
                whitePoints += 10;
            } else {
                blackPoints += 10;
            }
            updatePoints();
        } else {
            statusEl.textContent = "Stalemate! Game drawn! 🤝";
        }
    } else if (isCheck) {
        statusEl.textContent = "Check! ⚠️";
    } else {
        updateStatus();
    }
    
    draw();
}

// ========== UNDO ==========
function undoMove() {
    if (moveHistory.length === 0 || gameOver) return;
    
    const lastMove = moveHistory.pop();
    
    if (lastMove.capturedValue > 0) {
        const wasWhiteMove = lastMove.piece === lastMove.piece.toUpperCase();
        if (wasWhiteMove) {
            whitePoints -= lastMove.capturedValue;
        } else {
            blackPoints -= lastMove.capturedValue;
        }
        updatePoints();
    }
    
    board[lastMove.from.r] = replaceChar(board[lastMove.from.r], lastMove.from.c, lastMove.piece);
    board[lastMove.to.r] = replaceChar(board[lastMove.to.r], lastMove.to.c, lastMove.captured || ".");
    
    if (lastMove.castle === "king") {
        const isWhite = lastMove.piece === lastMove.piece.toUpperCase();
        const backRank = isWhite ? 7 : 0;
        board[backRank][7] = isWhite ? "R" : "r";
        board[backRank][5] = ".";
    } else if (lastMove.castle === "queen") {
        const isWhite = lastMove.piece === lastMove.piece.toUpperCase();
        const backRank = isWhite ? 7 : 0;
        board[backRank][0] = isWhite ? "R" : "r";
        board[backRank][3] = ".";
    }
    
    turn = lastMove.piece === lastMove.piece.toUpperCase() ? "white" : "black";
    promotionPending = null;
    gameOver = false;
    
    if (!timerInt) {
        timerInt = setInterval(runTimer, 1000);
    }
    
    updateStatus();
    draw();
}

// ========== INITIALIZE ==========
resetGame();