package main

import (
	"ds-project/internal/peers"
	"encoding/json"
	"log"
	"net/http"
	"os"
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

func main() {
	nodeID := os.Getenv("NODE_ID")

	log.Println("Node ID:", nodeID)

	prober := peers.NewProber(peers.ParsePeers(os.Getenv("PEERS")))
	prober.StartProber()

	peerApi := http.NewServeMux()
	peerApi.HandleFunc("/peer/ping", func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(map[string]string{"from": nodeID})
	})
	go func() {
		log.Fatal(http.ListenAndServe(":9090", peerApi))
	}()

	clientApi := http.NewServeMux()
	clientApi.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})
	clientApi.HandleFunc("/state", func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(map[string]any{"nodeID": nodeID, "peers": prober.GetStatus()})
	})
	log.Fatal(http.ListenAndServe(":8080", cors(clientApi)))
}
