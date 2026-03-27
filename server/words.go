// server/words.go
package main

import (
	_ "embed"
	"strings"
)

//go:embed words.txt
var wordsFile string

// WordList contains 2000 common 5-letter English words
// Full list available at: https://github.com/tabatkins/wordle-list
var WordList []string

func loadWords() {
	lines := strings.Split(wordsFile, "\n")

	for _, w := range lines {
		w = strings.TrimSpace(strings.ToLower(w))
		if w != "" {
			WordList = append(WordList, w)
		}
	}
}
