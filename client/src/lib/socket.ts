// client/src/lib/socket.ts
type MessageHandler = (data: Record<string, unknown>) => void;

export class GameSocket {
    private ws: WebSocket | null = null;
    private handlers: Map<string, MessageHandler> = new Map();
    private queue: { type: string; payload: Record<string, unknown> }[] = [];
    private ready = false;

    on(type: string, handler: MessageHandler): void {
        this.handlers.set(type, handler);
        this.queue = this.queue.filter(msg => {
            if (msg.type === type) {
                handler(msg.payload);
                return false;
            }
            return true;
        });
    }

    connect(roomId: string, serverUrl: string): Promise<void> {
        return new Promise((resolve, reject) => {
            const wsUrl = `${serverUrl}/ws?room=${roomId}`;
            this.ws = new WebSocket(wsUrl);

            this.ws.onopen = () => {
                this.ready = true;
                resolve();
            };

            this.ws.onerror = () => {
                reject(new Error('WebSocket connection failed. Is the GO server running?'));
            };

            this.ws.onclose = () => {
                this.ready = false;
            };

            this.ws.onmessage = (event) => {
                try {
                    const msg = JSON.parse(event.data as string) as {
                        type: string;
                        payload: Record<string, unknown>;
                    };
                    const handler = this.handlers.get(msg.type);
                    if (handler) {
                        handler(msg.payload);
                    } else {
                        this.queue.push({ type: msg.type, payload: msg.payload ?? {}});
                    }
                } catch { /* ignore malformed messages */ }
            };
        });
    }

    sendGuess(guess: string) {
        if (!this.ws || !this.ready) return;
        this.ws.send(JSON.stringify({ type: 'guess', guess }));
    }

    disconnect() {
        this.ws?.close();
        this.ws = null;
        this.ready = false;
        this.queue = [];
    }
}