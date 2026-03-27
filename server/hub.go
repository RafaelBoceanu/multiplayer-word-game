// server/hub.go
package main

import (
	"encoding/json"
	"log"
	"net/http"
	"sync"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
)

type Hub struct {
	Rooms    map[string]*Room
	WordList []string
	mu       sync.RWMutex
}

func NewHub(wordList []string) *Hub {
	return &Hub{
		Rooms:    make(map[string]*Room),
		WordList: wordList,
	}
}

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
}

func (h *Hub) CreateRoom(w http.ResponseWriter, r *http.Request) {
	roomID := uuid.New().String()[:8]

	h.mu.Lock()
	h.Rooms[roomID] = &Room{ID: roomID, WordList: h.WordList}
	h.mu.Unlock()

	log.Printf("Room created: %s", roomID)

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"roomId": roomID})
}

func (h *Hub) HandleWS(w http.ResponseWriter, r *http.Request) {
	roomID := r.URL.Query().Get("room")

	h.mu.RLock()
	room, ok := h.Rooms[roomID]
	h.mu.RUnlock()

	if !ok {
		log.Printf("Room not found: %s", roomID)
		http.Error(w, "Room not found", 404)
		return
	}

	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Println("WS upgrade error:", err)
		return
	}

	player := &Player{ID: uuid.New().String()[:8], Conn: conn}

	added, shouldStart := room.AddPlayer(player)

	if !added {
		conn.WriteMessage(websocket.TextMessage, []byte(`{"type":"error","payload":{"message":"Room is full"}}`))
		conn.Close()
		return
	}

	log.Printf("Player %s joined room %s", player.ID, roomID)

	// Notify player of their ID
	joinMsg, _ := json.Marshal(OutgoingMsg{
		Type: "joined",
		Payload: map[string]string{
			"playerId": player.ID,
			"roomId":   roomID,
		},
	})
	conn.WriteMessage(websocket.TextMessage, joinMsg)

	if shouldStart {
		room.StartGame()
	}

	// Read loop
	defer conn.Close()
	for {
		_, raw, err := conn.ReadMessage()
		if err != nil {
			log.Printf("Player %s disconnected from room %s", player.ID, roomID)
			break
		}
		var msg IncomingMsg
		if err := json.Unmarshal(raw, &msg); err != nil {
			continue
		}
		if msg.Type == "guess" {
			room.HandleGuess(player.ID, msg.Guess)
		}
	}
}
