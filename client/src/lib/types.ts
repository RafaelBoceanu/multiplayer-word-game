// client/src/lib/types.ts
export type LetterResult = 'correct' | 'present' | 'absent' | 'empty';

export type GuessResult = { letter: string; result: LetterResult };

export type GameState = {
    roomId: string;
    myId: string;
    opponentId: string | null;
    myGuesses: GuessResult[][];
    opponentGuesses: GuessResult[][];
    gameStarted: boolean;
    gameOver: boolean;
    winner: string | null; // playerId of winner or null
    currentInput: string;
    error: string;
};