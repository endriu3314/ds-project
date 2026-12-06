package causal

import (
	"fmt"
	"sync"
)

type Message struct {
	ID        string `json:"id"`
	CreatedBy string `json:"created_by"`
	Text      string `json:"text"`
	ReplyTo   string `json:"replyTo"`
}

type NaiveFeed struct {
	mu   sync.RWMutex
	self string
	seq  int
	msgs []Message
	seen map[string]bool
}

func NewNaiveFeed(self string) *NaiveFeed {
	return &NaiveFeed{self: self, seen: map[string]bool{}}
}

func (f *NaiveFeed) Post(text, replyTo string) Message {
	f.mu.Lock()
	defer f.mu.Unlock()

	f.seq++
	m := Message{
		ID:        fmt.Sprintf("%s-%d", f.self, f.seq),
		CreatedBy: f.self,
		Text:      text,
		ReplyTo:   replyTo,
	}
	f.add(m)

	return m
}

func (f *NaiveFeed) add(m Message) {
	if f.seen[m.ID] {
		return
	}

	f.seen[m.ID] = true
	f.msgs = append(f.msgs, m)
}

func (f *NaiveFeed) Receive(m Message) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.add(m)
}

func (f *NaiveFeed) List() []Message {
	f.mu.RLock()
	defer f.mu.RUnlock()

	out := make([]Message, len(f.msgs))
	copy(out, f.msgs)

	return out
}
