package causal

import (
	"fmt"
	"sync"
)

type CausalMessage struct {
	ID        string         `json:"id"`
	CreatedBy string         `json:"created_by"`
	Text      string         `json:"text"`
	ReplyTo   string         `json:"replyTo"`
	Clock     map[string]int `json:"clock"`
}

type CausalFeed struct {
	mu        sync.RWMutex
	self      string
	clock     map[string]int
	delivered []CausalMessage
	pending   []CausalMessage
	seen      map[string]bool
}

func copyClock(c map[string]int) map[string]int {
	out := make(map[string]int, len(c))
	for k, v := range c {
		out[k] = v
	}
	return out
}

func NewCausalFeed(self string) *CausalFeed {
	return &CausalFeed{
		self:  self,
		clock: map[string]int{},
		seen:  map[string]bool{},
	}
}

func (f *CausalFeed) Post(text, replyTo string) CausalMessage {
	f.mu.Lock()
	defer f.mu.Unlock()

	f.clock[f.self]++
	m := CausalMessage{
		ID:        fmt.Sprintf("%s-%d", f.self, f.clock[f.self]),
		CreatedBy: f.self,
		Text:      text,
		ReplyTo:   replyTo,
		Clock:     copyClock(f.clock),
	}
	f.seen[m.ID] = true
	f.delivered = append(f.delivered, m)
	return m
}

func (f *CausalFeed) Receive(m CausalMessage) {
	f.mu.Lock()
	defer f.mu.Unlock()

	if f.seen[m.ID] {
		return
	}
	f.seen[m.ID] = true
	f.pending = append(f.pending, m)
	f.drain()
}

func (f *CausalFeed) drain() {
	for {
		progress := false
		for i, m := range f.pending {
			if f.canDeliver(m) {
				f.clock[m.CreatedBy]++
				f.delivered = append(f.delivered, m)
				f.pending = append(f.pending[:i], f.pending[i+1:]...)
				progress = true
				break
			}
		}
		if !progress {
			return
		}
	}
}

func (f *CausalFeed) canDeliver(m CausalMessage) bool {
	if m.Clock[m.CreatedBy] != f.clock[m.CreatedBy]+1 {
		return false
	}

	for node, n := range m.Clock {
		if node != m.CreatedBy && n > f.clock[node] {
			return false
		}
	}
	return true
}

func (f *CausalFeed) List() []CausalMessage {
	f.mu.RLock()
	defer f.mu.RUnlock()
	out := make([]CausalMessage, len(f.delivered))
	copy(out, f.delivered)
	return out
}

func (f *CausalFeed) Pending() []CausalMessage {
	f.mu.RLock()
	defer f.mu.RUnlock()
	out := make([]CausalMessage, len(f.pending))
	copy(out, f.pending)
	return out
}
