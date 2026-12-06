package eventual

import "sync"

type PNState struct {
	P map[string]int `json:"p"`
	N map[string]int `json:"n"`
}

func (s PNState) Value() int {
	v := 0
	for _, x := range s.P {
		v += x
	}
	for _, x := range s.N {
		v -= x
	}
	return v
}

func maxMerge(a, b map[string]int) map[string]int {
	out := make(map[string]int, len(a))
	for k, v := range a {
		out[k] = v
	}

	for k, v := range b {
		if cur, ok := out[k]; !ok || v > cur {
			out[k] = v
		}
	}

	return out
}

func MergePN(a, b PNState) PNState {
	return PNState{P: maxMerge(a.P, b.P), N: maxMerge(a.N, b.N)}
}

type PNCounter struct {
	mu    sync.RWMutex
	self  string
	state PNState
}

func NewPNCounter(self string) *PNCounter {
	return &PNCounter{
		self:  self,
		state: PNState{P: map[string]int{}, N: map[string]int{}},
	}
}

func (c *PNCounter) Inc() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.state.P[c.self]++
	return c.state.Value()
}

func (c *PNCounter) Dec() int {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.state.N[c.self]++
	return c.state.Value()
}

func (c *PNCounter) Value() int {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.state.Value()
}

func (c *PNCounter) Snapshot() PNState {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return MergePN(c.state, PNState{})
}

func (c *PNCounter) Merge(other PNState) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.state = MergePN(c.state, other)
}
