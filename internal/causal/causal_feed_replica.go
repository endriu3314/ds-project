package causal

import (
	"encoding/json"
	"net/http"
	"time"
)

type CausalFeedReplica struct {
	feed   *CausalFeed
	peers  map[string]string
	client *http.Client
}

func NewCausalFeedReplica(self string, peers map[string]string) *CausalFeedReplica {
	return &CausalFeedReplica{
		feed:   NewCausalFeed(self),
		peers:  peers,
		client: &http.Client{Timeout: 10 * time.Second},
	}
}

func (fr *CausalFeedReplica) PostMessage(text, replyTo string) CausalMessage {
	m := fr.feed.Post(text, replyTo)
	broadcast(fr.client, fr.peers, "/peer/feed-causal", m)
	return m
}

func (fr *CausalFeedReplica) List() []CausalMessage {
	return fr.feed.List()
}

func (fr *CausalFeedReplica) Pending() []CausalMessage {
	return fr.feed.Pending()
}

func (fr *CausalFeedReplica) HandlePeerMessage(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return
	}

	var m CausalMessage
	if err := json.NewDecoder(r.Body).Decode(&m); err != nil {
		http.Error(w, "bad body", http.StatusBadRequest)
		return
	}

	fr.feed.Receive(m)
	w.WriteHeader(http.StatusNoContent)
}
