package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
)

func main() {
	nodeID := os.Getenv("NODE_ID")

	log.Println("Node ID:", nodeID)

	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Write([]byte("ok"))
	})
	mux.HandleFunc("/state", func(w http.ResponseWriter, r *http.Request) {
		json.NewEncoder(w).Encode(map[string]any{"nodeID": nodeID})
	})
	log.Fatal(http.ListenAndServe(":8080", mux))
}
