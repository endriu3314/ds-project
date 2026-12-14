package eventual

import (
	"log"
	"net/http"
	"time"
)

type NaiveLikes struct {
	counter NaiveCounter
	peers   map[string]string
	client  *http.Client
}

func NewNaiveLikes(peers map[string]string) *NaiveLikes {
	return &NaiveLikes{
		peers:  peers,
		client: &http.Client{Timeout: 10 * time.Second},
	}
}

func (l *NaiveLikes) Like() int {
	n := l.counter.Inc()
	for id, addr := range l.peers {
		go l.propagateToPeer(id, addr)
	}
	return n
}

func (l *NaiveLikes) Value() int {
	return l.counter.Value()
}

func (l *NaiveLikes) propagateToPeer(id, address string) {
	response, err := l.client.Post("http://"+address+"/peer/like", "text/plain", nil)

	if err != nil {
		log.Printf("like to %s lost: %v", id, err)
		return
	}

	defer response.Body.Close()

	if response.StatusCode >= 300 {
		log.Printf("like to %s rejected: %s", id, response.Status)
	}
}

func (l *NaiveLikes) ReceiveLike() {
	l.counter.Inc()
}

func (l *NaiveLikes) HandlePeerLike(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return
	}
	l.ReceiveLike()
	w.WriteHeader(http.StatusNoContent)
}
