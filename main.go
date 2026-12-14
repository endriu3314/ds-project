package main

import (
	"ds-project/internal/causal"
	"ds-project/internal/eventual"
	"ds-project/internal/peers"
	"ds-project/internal/raft"
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"
)

func cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func likeHandler(l eventual.Likes) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "POST only", http.StatusMethodNotAllowed)
			return
		}
		json.NewEncoder(w).Encode(map[string]int{"likes": l.Like()})
	}
}

func feedHandler[T any](post func(text, replyTo string) T) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "POST only", http.StatusMethodNotAllowed)
			return
		}

		var in struct {
			Text    string `json:"text"`
			ReplyTo string `json:"replyTo"`
		}

		if err := json.NewDecoder(r.Body).Decode(&in); err != nil || in.Text == "" {
			http.Error(w, `need {"text": "..."}`, http.StatusBadRequest)
			return
		}

		json.NewEncoder(w).Encode(post(in.Text, in.ReplyTo))
	}
}

func main() {
	nodeID := os.Getenv("NODE_ID")

	log.Println("Node ID:", nodeID)

	peersMap := peers.ParsePeers(os.Getenv("PEERS"))
	prober := peers.NewProber(peersMap)
	prober.StartProber()

	naiveLikesService := eventual.NewNaiveLikes(peersMap)
	pnLikesService := eventual.NewPNLikes(nodeID, peersMap)
	pnLikesService.StartAntiEntropy(time.Second)

	naiveFeedService := causal.NewNaiveFeedReplica(nodeID, peersMap)
	causalFeedService := causal.NewCausalFeedReplica(nodeID, peersMap)

	raftPeers, err := raft.ParseRaftPeers(os.Getenv("RAFT_PEERS"))
	if err != nil {
		log.Fatalf("RAFT_PEERS: %v", err)
	}

	raftBind := ":7000"

	raftNode, err := raft.NewNode(raft.Config{
		ID:          nodeID,
		BindAddress: raftBind,
		Advertise:   os.Getenv("RAFT_ADDR"),
		Peers:       raftPeers,
		StartNode:   os.Getenv("RAFT_BOOTSTRAP") == "true",
	})
	if err != nil {
		log.Fatalf("raft.NewNode: %v", err)
	}

	forwardService := raft.NewForwarder(raftNode, peersMap)
	naiveSeatsService := raft.NewNaiveSeats(nodeID, peersMap)

	peerApi := http.NewServeMux()
	peerApi.HandleFunc("/peer/ping", func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(map[string]string{"from": nodeID})
	})
	peerApi.HandleFunc("/peer/like", naiveLikesService.HandlePeerLike)
	peerApi.HandleFunc("/peer/sync", pnLikesService.HandleSync)
	peerApi.HandleFunc("/peer/feed", naiveFeedService.HandlePeerMessage)
	peerApi.HandleFunc("/peer/feed-causal", causalFeedService.HandlePeerMessage)
	peerApi.HandleFunc("/peer/raft/forward", forwardService.PeerApplyHandler)
	peerApi.HandleFunc("/peer/seat", naiveSeatsService.HandlePeerSeat)
	go func() {
		log.Fatal(http.ListenAndServe(":9090", peerApi))
	}()

	clientApi := http.NewServeMux()
	clientApi.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})
	clientApi.HandleFunc("/state", func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(map[string]any{
			"nodeID":      nodeID,
			"peers":       prober.GetStatus(),
			"likes":       map[string]int{"naive": naiveLikesService.Value(), "pn": pnLikesService.Value()},
			"feed":        map[string]any{"naive": naiveFeedService.List(), "causal": causalFeedService.List()},
			"feedPending": causalFeedService.Pending(),
			"raft":        raftNode.Status(),
			"seats":       map[string]any{"naive": naiveSeatsService.List()},
		})
	})
	clientApi.HandleFunc("/likes/naive", likeHandler(naiveLikesService))
	clientApi.HandleFunc("/likes/pn", likeHandler(pnLikesService))
	clientApi.HandleFunc("/feed/naive", feedHandler(naiveFeedService.PostMessage))
	clientApi.HandleFunc("/feed/causal", feedHandler(causalFeedService.PostMessage))
	clientApi.HandleFunc("/seats/raft", forwardService.ReadHandler())
	clientApi.HandleFunc("/seats/raft/book", forwardService.ReserveAndReleaseHandler(raft.OpBook))
	clientApi.HandleFunc("/seats/raft/release", forwardService.ReserveAndReleaseHandler(raft.OpRelease))
	clientApi.HandleFunc("/seats/naive", naiveSeatsService.ReadHandler())
	clientApi.HandleFunc("/seats/naive/book", naiveSeatsService.BookHandler())
	clientApi.HandleFunc("/seats/naive/release", naiveSeatsService.ReleaseHandler())
	log.Fatal(http.ListenAndServe(":8080", cors(clientApi)))
}
