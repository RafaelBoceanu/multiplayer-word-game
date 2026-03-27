// client/src/App.tsx
import { useState, useEffect,  useCallback, useRef} from 'react';
import Board from './components/Board';
import { GameSocket } from './lib/socket';
import type { GameState, GuessResult } from './lib/types';

const SERVER = `${window.location.protocol}//${window.location.host}`;
const WS_SERVER = `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}`;
const KB_ROWS = [
  ['Q','W','E','R','T','Y','U','I','O','P'],
  ['A','S','D','F','G','H','J','K','L'],
  ['ENTER','Z','X','C','V','B','N','M','⌫'],
];

const emptyState = (): GameState => ({
  roomId: '', myId: '', opponentId: null,
  myGuesses: [], opponentGuesses: [],
  gameStarted: false, gameOver: false, winner: null,
  currentInput: '', error: '',
});

export default function App() {
  const [state, setState] = useState<GameState>(emptyState());
  const [view, setView] = useState<'lobby' | 'waiting' | 'game' | 'end'>('lobby');    
  const [joinId, setJoinId] = useState('');
  const stateRef = useRef(state);
  stateRef.current = state;

  const socketRef = useRef<GameSocket | null>(null);


  const update = (patch: Partial<GameState>) =>
    setState(prev => ({ ...prev, ...patch }));

  const connectToRoom = useCallback(async (roomId: string) => {
    socketRef.current?.disconnect();
    const socket = new GameSocket();
    socketRef.current = socket;

    socket.on('joined', (p) => {
      update({ 
        roomId: p.roomId as string, 
        myId: p.playerId as string 
      });
      setView('waiting');
    });

    socket.on('game_start', () => {
      update({ gameStarted: true });
      setView('game');
    });

    socket.on('guess_result', (p) => {
      setState(prev => {
        const results  = p.results as GuessResult[];
        const playerId = p.playerId as string;
        const won      = p.won as boolean;
        const isMe     = playerId === prev.myId;

        const next: GameState = {
          ...prev,
          currentInput:    isMe ? '' : prev.currentInput,
          myGuesses:       isMe ? [...prev.myGuesses, results] : prev.myGuesses,
          opponentGuesses: !isMe ? [...prev.opponentGuesses, results] : prev.opponentGuesses,
        };

        if (won) {
          return { ...next, gameOver: true, winner: p.playerId as string };
        }
        return next;
      });

      if (p.won) setView('end');
    });

    socket.on('invalid_word', () => {
      update({ error: 'Not a valid word' });
  });

    socket.on('error', (p) => {
      update({ error: (p.message as string) ?? 'Connection error'});
    });

    try {
      await socket.connect(roomId, WS_SERVER);
    } catch (err) {
      update({ error: err instanceof Error ? err.message : 'Connection failed' });
    }
  }, []);    

  const handleCreate = async () => {
    try{
      const res = await fetch(`${SERVER}/create-room`, { method: 'POST' });
      const data = await res.json() as { roomId: string };
      await connectToRoom(data.roomId);
    } catch {
      update({ error: 'Could not reach server. Is the GO server running?' });
    }
  };

  const handleJoin = async () => {    
    const id = joinId.trim();
    if(!id) return;
    await connectToRoom(id);
  };

  const handleKey = useCallback((key: string) => {
    const s = stateRef.current;
    if (!s.gameStarted || s.gameOver) return;

    const k = key.toUpperCase();

    if (k === 'ENTER' || k === 'RETURN') {
      if (s.currentInput.length !== 5) {
        update({ error: 'Word must be 5 letters' });
        return;
      }
      update({ currentInput: '', error: '' });
      socketRef.current?.sendGuess(s.currentInput);
      return;
    }


    if (k === 'BACKSPACE' || k === '⌫') {
      update({ currentInput: s.currentInput.slice(0, -1), error: '' });
      return;
    }

    if (/^[A-Z]$/.test(k) && s.currentInput.length < 5) {
      update({ currentInput: s.currentInput + k, error: '' });
    }
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if(e.ctrlKey || e.metaKey || e.altKey) return;
      handleKey(e.key);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKey]);

  useEffect(() => () => { socketRef.current?.disconnect(); }, []);

  if (view === 'lobby') return (
      <div className='min-h-screen flex items-center justify-center bg-gray-50'>
        <div className='max-w-sm mx-auto px-6 py-10 space-y-6 text-center bg-white rounded-2xl shadow'>
          <h1 className='text-3xl font-bold tracking-tight'>Word Race</h1>
          <p className='text-gray-500 text-sm'>
            Race a friend to guess the same word
          </p>

          {state.error && (
            <p className='text-red-600 text-sm'>{state.error}</p>
          )}

          <button 
            onClick={handleCreate}
            className='w-full bg-amber-600 hover:bg-amber-700 text-white py-3 rounded-xl font-semibold transition-colors'>
              Create Room
            </button>

            <div className='flex gap-2'>
              <input 
                className='flex-1 border rounded-xl px-3 py-2 text-sm uppercase tracking-widest font-mono'
                placeholder='e.g. 8e2b88b9' 
                value={joinId} 
                onChange={e => setJoinId(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleJoin()}
                maxLength={8} 
              />
              <button 
                onClick={handleJoin}
                className='bg-gray-800 hover:bg-gray-900 text-white px-4 rounded-xl text-sm transition-colors'>
                  Join
                </button>
            </div>
        </div>
      </div>
    );
  

    if (view === 'waiting') return (
      <div className='min-h-screen flex items-center justify-center bg-gray-50'>
        <div className='max-w-sm w-full mx-auto px-6 py-10 text-center space-y-4 bg-white rounded-2xl shadow'>
          <div className='animate-pulse text-3xl'>⏳</div>
          <h2 className='text-xl font-semibold'>Waiting for opponent...</h2>
          <p className='text-sm text-gray-500'>Share this room code:</p>
          <p className='text-4xl font-mono font-bold tracking-widest text-amber-600'>{state.roomId}</p>
          <p className='text-xs text-gray-400'>Or share the full URL and they can paste the code above</p>
        </div>
      </div>
    );

    if (view === 'game' || view === 'end') return (
      <div className='min-h-screen bg-gray-50 flex flex-col items-center py-6 gap-4'>

        {/* Header */}
        <div className='flex items-center gap-4'>
          <h1 className='text-xl font-bold'>Word Race</h1>
          <span className='text-xs bg-gray-200 px-2 py-1 rounded fat-mono'>{state.roomId}</span>
        </div>

        {/* End game banner */}
        {view === 'end' && (
          <div className={[
            'px-6 py-3 rounded-xl font-semibold text-white',
            state.winner === state.myId ? 'bg-green-600' : 'bg-green-500',
          ].join(' ')}>
            {state.winner === state.myId ? 'You won' : 'Opponent won!'}
          </div>
        )}

        {/* Error message */}
        {state.error && (
          <p className='text-red-600 text-sm font-medium'>{state.error}</p>
        )}

        {/* Side-by-side boards */}
        <div className='flex gap-8 flex-wrap justify-center'>
          <Board
            guesses={state.myGuesses}
            currentInput={view === 'game' ? state.currentInput : ''}
            label='You'
          />
          <Board
            guesses={state.opponentGuesses}
            label='Opponent'
          />
        </div>

        {/* On-screen keyboard - three rows */}
        {view === 'game' && (
          <div className='flex flex-col items-center gap-1 mt-2'>
            {KB_ROWS.map((row, ri) => (
              <div key={ri} className='flex gap-1'>
                {row.map(key => {
                  const isWide = key === 'ENTER' || key === '⌫';
                  return (
                    <button
                      key={key}
                      onClick={() => handleKey(key)}
                      className={[
                        'h-14 rounded-lg font-semibold text-sm select-none',
                        'bg-gray-200 hover:bg-gray-300 active:scale-95 transition-all',
                        isWide ? 'px-3 text-xs' : 'w-10',
                      ].join(' ')}
                    >
                      {key}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
        
        {/* Play again */}
        {view === 'end' && (
          <button
            onClick={() => {
              socketRef.current?.disconnect();
              setState(emptyState());
              setView('lobby');
            }}
            className='mt-4 bg-amber-600 hover:bg-amber-700 text-white px-6 py-2 rounded-xl font-semibold'
          >
            Play again
          </button>
        )}
      </div>
    );

  return null;
}

