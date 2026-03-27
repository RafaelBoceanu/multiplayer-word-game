// client/src/components/Board.tsx
import type { GuessResult, LetterResult } from "../lib/types";

const TILE_BG: Record<LetterResult, string> = {
    correct: '#16a34a',
    present: '#eab308',
    absent:  '#4b5563',
    empty:   '#ffffff',
};

const TILE_BORDER: Record<LetterResult, string> = {
    correct: '#16a34a',
    present: '#eab308',
    absent:  '#4b5563',
    empty:   '#d1d5db',
};

const TILE_COLOR: Record<LetterResult, string> = {
    correct: 'ffffff',
    present: 'ffffff',
    absent:  'ffffff',
    empty:   '111827',
};

type Props = {
    guesses: GuessResult[][];
    currentInput?: string;
    label?: string;
};

export default function Board({ guesses, currentInput = "", label }: Props) {
    const rows: GuessResult[][] = Array.from({ length: 6 }, (_, rowIdx) => {
        if (rowIdx < guesses.length) {
            return guesses[rowIdx];
        }
        
        if (rowIdx === guesses.length) {
            return Array.from({ length: 5 }, (_, colIdx): GuessResult => ({
                letter: currentInput[colIdx] ?? '',
                result: 'empty',
            }));
        }

        return Array.from({ length: 5 }, (): GuessResult => ({ 
            letter: '', 
            result: 'empty' 
        }));
    });

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
            {label && (
                <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 500 }}>
                    {label}
                </p>
            )}
            
            {rows.map((row, rowIdx) => (
                <div key={rowIdx} style={{ display: 'flex', gap: 4 }}>
                    {row.map((cell, colIdx) => (
                        <div 
                            key={colIdx}
                            style={{
                                width: 48,
                                height: 48,
                                flexShrink: 0,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 20,
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                border: `2px solid ${TILE_BORDER[cell.result]}`,
                                backgroundColor: TILE_BG[cell.result],
                                color: TILE_COLOR[cell.result],
                                borderRadius: 4,
                                transition: 'background-color 0.2s, border-color 0.2s',
                                userSelect: 'none',
                            }}
                        >
                            {cell.letter}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}