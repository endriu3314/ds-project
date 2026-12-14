package eventual

import (
	"bytes"
	"encoding/json"
	"log"
	"math/rand"
	"net/http"
	"time"
)

type Likes interface {
	Like() int
	Value() int
}

type PNLikes struct {
	counter *PNCounter
	peers   map[string]string
	ids     []string
	client  *http.Client
}

func NewPNLikes(self string, peers map[string]string) *PNLikes {
	ids := make([]string, 0, len(peers))

	for id := range peers {
		ids = append(ids, id)
	}

	return &PNLikes{
		counter: NewPNCounter(self),
		peers:   peers,
		ids:     ids,
		client:  &http.Client{Timeout: 10 * time.Second},
	}
}

func (l *PNLikes) Like() int {
	return l.counter.Inc()
}

func (l *PNLikes) Value() int {
	return l.counter.Value()
}

func (l *PNLikes) StartAntiEntropy(interval time.Duration) {
	go func() {
		for range time.Tick(interval) {
			l.syncWithRandomPeer()
		}
	}()
}

func (l *PNLikes) syncWithRandomPeer() {
	if len(l.ids) == 0 {
		return
	}
	id := l.ids[rand.Intn(len(l.ids))]

	body, _ := json.Marshal(l.counter.Snapshot())
	resp, err := l.client.Post("http://"+l.peers[id]+"/peer/sync", "application/json", bytes.NewReader(body))
	if err != nil {
		log.Printf("sync with %s failed: %v", id, err)
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		log.Printf("sync with %s rejected: %s", id, resp.Status)
		return
	}

	var remote PNState
	if err := json.NewDecoder(resp.Body).Decode(&remote); err != nil {
		log.Printf("sync with %s: bad reply: %v", id, err)
		return
	}
	l.counter.Merge(remote)
}

func (l *PNLikes) HandleSync(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return
	}
	var remote PNState
	if err := json.NewDecoder(r.Body).Decode(&remote); err != nil {
		http.Error(w, "bad body", http.StatusBadRequest)
		return
	}
	l.counter.Merge(remote)
	json.NewEncoder(w).Encode(l.counter.Snapshot())
}
