// server/room.go
package main

import (
	"encoding/json"
	"log"
	"math/rand"
	"sync"

	"github.com/gorilla/websocket"
)

type Player struct {
	ID      string
	Conn    *websocket.Conn
	Guesses [][]GuessResult
	Won     bool
}

type Room struct {
	ID       string
	Players  [2]*Player
	Word     string
	Started  bool
	WordList []string
	mu       sync.Mutex
}

type IncomingMsg struct {
	Type     string `json:"type"`
	Guess    string `json:"guess,omitempty"`
	PlayerID string `json:"playerId"`
}

type OutgoingMsg struct {
	Type    string      `json:"type"`
	Payload interface{} `json:"payload"`
}

func (r *Room) Broadcast(msg OutgoingMsg) {
	data, err := json.Marshal(msg)
	if err != nil {
		log.Println("Broadcast marshal error:", err)
		return
	}
	for _, p := range r.Players {
		if p != nil {
			if err := p.Conn.WriteMessage(websocket.TextMessage, data); err != nil {
				log.Printf("Broadcast write error to player %s: %v", p.ID, err)
			}
		}
	}
}

func (r *Room) SendTo(playerID string, msg OutgoingMsg) {
	data, _ := json.Marshal(msg)
	for _, p := range r.Players {
		if p != nil && p.ID == playerID {
			p.Conn.WriteMessage(websocket.TextMessage, data)
			return
		}
	}
}

func (r *Room) AddPlayer(p *Player) (added bool, shouldStart bool) {
	r.mu.Lock()
	defer r.mu.Unlock()

	for i, slot := range r.Players {
		if slot == nil {
			r.Players[i] = p
			if r.Players[0] != nil && r.Players[1] != nil {
				return true, true
			}
			return true, false
		}
	}
	return false, false // Room full
}

func (r *Room) StartGame() {
	if len(r.WordList) == 0 {
		log.Println("ERROR: WordList is empty - words.txt may not have been embedded correctly")
		r.Broadcast(OutgoingMsg{
			Type:    "error",
			Payload: map[string]string{"message": "Server error: word list is empty. Check server logs."},
		})
		return
	}

	r.Word = r.WordList[rand.Intn(len(r.WordList))]
	r.Started = true
	log.Printf("Room %s: starting, word chosen", r.ID)

	r.Broadcast(OutgoingMsg{
		Type:    "game_start",
		Payload: map[string]interface{}{"message": "Game starting!"},
	})
}

func (r *Room) HandleGuess(playerID, guess string) {
	r.mu.Lock()

	if !r.Started {
		r.mu.Unlock()
		return
	}

	if len(guess) != 5 || !IsValidWord(guess, r.WordList) {
		r.mu.Unlock()
		r.SendTo(playerID, OutgoingMsg{Type: "invalid_word", Payload: nil})
		return
	}

	results := EvaluateGuess(guess, r.Word)
	won := true
	for _, res := range results {
		if res.Result != Correct {
			won = false
			break
		}
	}

	for _, p := range r.Players {
		if p != nil && p.ID == playerID {
			p.Guesses = append(p.Guesses, results)
			p.Won = won
		}
	}

	r.mu.Unlock()

	r.Broadcast(OutgoingMsg{
		Type: "guess_result",
		Payload: map[string]interface{}{
			"playerId": playerID,
			"guess":    guess,
			"results":  results,
			"won":      won,
		}})
}
