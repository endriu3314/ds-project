package eventual

import "sync"

type NaiveCounter struct {
	mu sync.RWMutex
	n  int
}

func (c *NaiveCounter) Inc() int {
	c.mu.Lock()
	defer c.mu.Unlock()

	c.n++
	return c.n
}

func (c *NaiveCounter) Value() int {
	c.mu.RLock()
	defer c.mu.RUnlock()

	return c.n
}
