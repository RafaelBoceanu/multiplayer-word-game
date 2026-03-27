// server/game.go
package main

import "strings"

type LetterResult string

const (
	Correct LetterResult = "correct" // Right letter, right position
	Present LetterResult = "present" // Right letter, wrong position
	Absent  LetterResult = "absent"  // Letter not present in word
)

type GuessResult struct {
	Letter string       `json:"letter"`
	Result LetterResult `json:"result"`
}

// EvaluateGuess compares a guess against the target worn and returns
// per-letter results. Handles duplicate letters correctly
func EvaluateGuess(guess, target string) []GuessResult {
	guess = strings.ToLower(guess)
	target = strings.ToLower(target)
	results := make([]GuessResult, 5)
	used := make([]bool, 5) // Target positions already matched

	// First pass: find correct positions
	for i := 0; i < 5; i++ {
		results[i] = GuessResult{Letter: string(guess[i]), Result: Absent}
		if guess[i] == target[i] {
			results[i].Result = Correct
			used[i] = true
		}
	}

	// Second pass: find present letters (not already matched)
	for i := 0; i < 5; i++ {
		if results[i].Result == Correct {
			continue
		}
		for j := 0; j < 5; j++ {
			if !used[j] && guess[i] == target[j] {
				results[i].Result = Present
				used[j] = true
				break
			}
		}
	}

	return results
}

func IsValidWord(word string, wordList []string) bool {
	w := strings.ToLower(word)
	for _, valid := range wordList {
		if valid == w {
			return true
		}
	}
	return false
}
