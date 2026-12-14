package raft

import (
	"bytes"
	"encoding/json"
	"log"
	"net/http"
	"slices"
	"sync"
	"time"
)

type seatUpdate struct {
	Seat    string `json:"seat"`
	Owner   string `json:"owner"`
	Version uint   `json:"version"`
}

type NaiveSeats struct {
	mu     sync.Mutex
	self   string
	seats  map[string]Seat
	peers  map[string]string
	client *http.Client
}

func NewNaiveSeats(self string, peers map[string]string) *NaiveSeats {
	return &NaiveSeats{
		self:   self,
		seats:  map[string]Seat{},
		peers:  peers,
		client: &http.Client{Timeout: 10 * time.Second},
	}
}

func (ns *NaiveSeats) Book(seat, user string, gap time.Duration) Result {
	ns.mu.Lock()
	current := ns.seats[seat]
	ns.mu.Unlock()

	if current.Owner != "" {
		return Result{
			Status:  "taken",
			Seat:    seat,
			Owner:   current.Owner,
			Version: current.Version,
		}
	}

	time.Sleep(gap)

	ns.mu.Lock()
	current = ns.seats[seat]
	booked := Seat{Owner: user, Version: current.Version + 1}
	ns.seats[seat] = booked
	ns.mu.Unlock()

	ns.broadcast(seatUpdate{Seat: seat, Owner: booked.Owner, Version: booked.Version})

	return Result{
		Status:  "ok",
		Seat:    seat,
		Owner:   user,
		Version: booked.Version,
	}
}

func (ns *NaiveSeats) Release(seat string) Result {
	ns.mu.Lock()
	current := ns.seats[seat]
	released := Seat{Owner: "", Version: current.Version + 1}
	ns.seats[seat] = released
	ns.mu.Unlock()

	ns.broadcast(seatUpdate{Seat: seat, Owner: released.Owner, Version: released.Version})

	return Result{
		Status:  "ok",
		Seat:    seat,
		Version: released.Version,
	}
}

func (ns *NaiveSeats) broadcast(update seatUpdate) {
	body, err := json.Marshal(update)
	if err != nil {
		log.Printf("broadcast /peer/seat: %v", err)
		return
	}

	for id, address := range ns.peers {
		go func(id, address string) {
			response, err := ns.client.Post("http://"+address+"/peer/seat", "application/json", bytes.NewReader(body))
			if err != nil {
				log.Printf("broadcast /peer/seat to %s: %v", id, err)
				return
			}
			defer response.Body.Close()

			if response.StatusCode >= 300 {
				log.Printf("broadcast /peer/seat to %s rejected: %d", id, response.StatusCode)
			}
		}(id, address)
	}
}

func (ns *NaiveSeats) HandlePeerSeat(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return
	}

	var update seatUpdate
	if err := json.NewDecoder(r.Body).Decode(&update); err != nil {
		http.Error(w, "bad body", http.StatusBadRequest)
		return
	}

	ns.mu.Lock()
	ns.seats[update.Seat] = Seat{Owner: update.Owner, Version: update.Version}
	ns.mu.Unlock()

	w.WriteHeader(http.StatusNoContent)
}

func (ns *NaiveSeats) List() map[string]Seat {
	ns.mu.Lock()
	defer ns.mu.Unlock()

	out := make(map[string]Seat, len(Seats))
	for _, s := range Seats {
		out[s] = ns.seats[s]
	}
	return out
}

func (ns *NaiveSeats) ReadHandler() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			http.Error(w, "GET only", http.StatusMethodNotAllowed)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(CommandResponse{
			Result:  Result{Status: "ok", Seats: ns.List()},
			Replica: ns.self,
		})
	}
}

func (ns *NaiveSeats) BookHandler() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "POST only", http.StatusMethodNotAllowed)
			return
		}

		var request struct {
			Seat  string `json:"seat"`
			User  string `json:"user"`
			GapMs int    `json:"gapMs"`
		}
		if err := json.NewDecoder(r.Body).Decode(&request); err != nil ||
			!slices.Contains(Seats, request.Seat) || request.User == "" {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{"error": "need a known seat and a user"})
			return
		}

		gap := 500 * time.Millisecond
		if request.GapMs > 0 {
			gap = time.Duration(request.GapMs) * time.Millisecond
		}

		res := ns.Book(request.Seat, request.User, gap)

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(CommandResponse{Result: res, Replica: ns.self})
	}
}

func (ns *NaiveSeats) ReleaseHandler() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "POST only", http.StatusMethodNotAllowed)
			return
		}

		var request SeatRequest
		if err := json.NewDecoder(r.Body).Decode(&request); err != nil {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{"error": "malformed json"})
			return
		}

		if !slices.Contains(Seats, request.Seat) {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{"error": "unknown seat"})
			return
		}

		res := ns.Release(request.Seat)

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(CommandResponse{Result: res, Replica: ns.self})
	}
}
