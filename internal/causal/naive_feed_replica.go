package causal

import (
	"bytes"
	"encoding/json"
	"log"
	"net/http"
	"time"
)

func broadcast(client *http.Client, peers map[string]string, path string, v any) {
	body, err := json.Marshal(v)
	if err != nil {
		log.Printf("broadcast %s: %v", path, err)
		return
	}

	for id, address := range peers {
		go func(id, address string) {
			response, err := client.Post("http://"+address+path, "application/json", bytes.NewReader(body))
			if err != nil {
				log.Printf("broadcast %s to %s: %v", path, id, err)
				return
			}
			defer response.Body.Close()

			if response.StatusCode >= 300 {
				log.Printf("broadcast %s to %s rejected: %d", path, id, response.StatusCode)
			}
		}(id, address)
	}
}

type NaiveFeedReplica struct {
	feed   *NaiveFeed
	peers  map[string]string
	client *http.Client
}

func NewNaiveFeedReplica(self string, peers map[string]string) *NaiveFeedReplica {
	return &NaiveFeedReplica{
		feed:   NewNaiveFeed(self),
		peers:  peers,
		client: &http.Client{Timeout: 10 * time.Second},
	}
}

func (fr *NaiveFeedReplica) PostMessage(text, replyTo string) Message {
	m := fr.feed.Post(text, replyTo)
	broadcast(fr.client, fr.peers, "/peer/feed", m)
	return m
}

func (fr *NaiveFeedReplica) List() []Message {
	return fr.feed.List()
}

func (fr *NaiveFeedReplica) HandlePeerMessage(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return
	}

	var m Message
	if err := json.NewDecoder(r.Body).Decode(&m); err != nil {
		http.Error(w, "bad body", http.StatusBadRequest)
		return
	}

	fr.feed.Receive(m)
	w.WriteHeader(http.StatusNoContent)
}
