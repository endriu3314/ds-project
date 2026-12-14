package peers

import (
	"net/http"
	"strings"
	"sync"
	"time"
)

type Status struct {
	OK        bool   `json:"ok"`
	Latency   int64  `json:"latency"`
	Error     string `json:"error"`
	CheckedAt string `json:"checkedAt"`
}

type Prober struct {
	addresses map[string]string
	client    *http.Client
	mu        sync.RWMutex
	status    map[string]Status
}

func ParsePeers(s string) map[string]string {
	out := map[string]string{}

	for _, part := range strings.Split(s, ",") {
		kv := strings.SplitN(part, "=", 2)
		out[kv[0]] = kv[1]
	}

	return out
}

func NewProber(addreses map[string]string) *Prober {
	return &Prober{
		addresses: addreses,
		client:    &http.Client{Timeout: 10 * time.Second},
		status:    map[string]Status{},
	}
}

func (p *Prober) StartProber() {
	for id, address := range p.addresses {
		go p.startLoop(id, address)
	}
}

func (p *Prober) startLoop(id, address string) {
	for {
		start := time.Now()
		status := Status{CheckedAt: time.Now().Format(time.RFC3339)}
		response, err := p.client.Get("http://" + address + "/peer/ping")

		if err != nil {
			status.Error = err.Error()
		} else {
			response.Body.Close()
			status.OK = true
			status.Latency = time.Since(start).Milliseconds()
		}

		p.mu.Lock()
		p.status[id] = status
		p.mu.Unlock()
		time.Sleep(time.Second)
	}
}

func (p *Prober) GetStatus() map[string]Status {
	p.mu.RLock()
	defer p.mu.RUnlock()

	out := make(map[string]Status)
	for k, v := range p.status {
		out[k] = v
	}
	return out
}
