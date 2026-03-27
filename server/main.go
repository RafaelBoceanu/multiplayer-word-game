// server/main.go
package main

import (
	"log"
	"net/http"
	"os"
)

func main() {
	loadWords()
	log.Printf("Loaded %d words", len(WordList))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	hub := NewHub(WordList) // Wordlist defined in words.go

	http.HandleFunc("/create-room", enableCORS(hub.CreateRoom))
	http.HandleFunc("/ws", hub.HandleWS)

	fs := http.FileServer(http.Dir("./dist"))
	http.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		path := "./dist" + r.URL.Path

		if _, err := os.Stat(path); err == nil {
			fs.ServeHTTP(w, r)
			return
		}

		http.ServeFile(w, r, ".dist/index/html")
	})

	log.Printf("Server listening on :%s", port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}

func enableCORS(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == "OPTIONS" {
			w.WriteHeader(200)
			return
		}
		next(w, r)
	}
}
