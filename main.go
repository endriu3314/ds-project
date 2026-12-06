package main

import (
	"ds-project/internal/eventual"
	"ds-project/internal/peers"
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

func main() {
	nodeID := os.Getenv("NODE_ID")

	log.Println("Node ID:", nodeID)

	peersMap := peers.ParsePeers(os.Getenv("PEERS"))
	prober := peers.NewProber(peersMap)
	prober.StartProber()

	naiveLikesService := eventual.NewNaiveLikes(peersMap)
	pnLikesService := eventual.NewPNLikes(nodeID, peersMap)
	pnLikesService.StartAntiEntropy(time.Second)

	peerApi := http.NewServeMux()
	peerApi.HandleFunc("/peer/ping", func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(map[string]string{"from": nodeID})
	})
	peerApi.HandleFunc("/peer/like", naiveLikesService.HandlePeerLike)
	peerApi.HandleFunc("/peer/sync", pnLikesService.HandleSync)
	go func() {
		log.Fatal(http.ListenAndServe(":9090", peerApi))
	}()

	clientApi := http.NewServeMux()
	clientApi.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})
	clientApi.HandleFunc("/state", func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(map[string]any{
			"nodeID": nodeID,
			"peers":  prober.GetStatus(),
			"likes":  map[string]int{"naive": naiveLikesService.Value(), "pn": pnLikesService.Value()},
		})
	})
	clientApi.HandleFunc("/likes/naive", likeHandler(naiveLikesService))
	clientApi.HandleFunc("/likes/pn", likeHandler(pnLikesService))
	log.Fatal(http.ListenAndServe(":8080", cors(clientApi)))
}
