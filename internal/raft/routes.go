package raft

import (
	"encoding/json"
	"net/http"
	"slices"
	"time"
)

var Seats = []string{"A1", "A2", "A3", "A4", "A5", "A6"}

type SeatRequest struct {
	Seat      string `json:"seat"`
	User      string `json:"user"`
	RequestId string `json:"requestId"`
}

type SeatResponse struct {
	Seats   map[string]Seat `json:"seats"`
	Term    uint64          `json:"term"`
	Index   uint64          `json:"index"`
	Replica string          `json:"replica"`
}

type CommandResponse struct {
	Result
	Replica string `json:"replica"`
}

func (f *Forwarder) ReserveAndReleaseHandler(operation string) http.HandlerFunc {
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

		if operation != OpRelease && request.User == "" {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]string{"error": "user required to reserve seat"})
			return
		}

		res, err := f.Submit(Command{
			Operation: operation,
			Seat:      request.Seat,
			User:      request.User,
			RequestID: request.RequestId,
		})
		if err != nil {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusInternalServerError)
			json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(CommandResponse{Result: res, Replica: f.node.ID})
	}
}

func (f *Forwarder) NaiveBookHandler() http.HandlerFunc {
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

		res, err := f.NaiveBook(request.Seat, request.User, gap)
		w.Header().Set("Content-Type", "application/json")
		if err != nil {
			w.WriteHeader(http.StatusInternalServerError)
			json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
			return
		}

		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(CommandResponse{Result: res, Replica: f.node.ID})
	}
}

func (f *Forwarder) ReadHandler() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			http.Error(w, "GET only", http.StatusMethodNotAllowed)
			return
		}

		res, err := f.Submit(Command{Operation: OpRead})
		if err != nil {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusInternalServerError)
			json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
			return
		}

		seats := make(map[string]Seat, len(Seats))
		for _, s := range Seats {
			seats[s] = res.Seats[s]
		}
		res.Seats = seats

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(CommandResponse{Result: res, Replica: f.node.ID})
	}
}

func (f *Forwarder) NaiveReadHandler() http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			http.Error(w, "GET only", http.StatusMethodNotAllowed)
			return
		}
		local := f.node.FSM.LocalSeats()
		seats := make(map[string]Seat, len(Seats))
		for _, s := range Seats {
			seats[s] = local[s]
		}
		st := f.node.Status()

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(CommandResponse{
			Result: Result{
				Status: "ok",
				Seats:  seats,
				Term:   st.Term,
				Index:  st.AppliedIndex,
			},
			Replica: f.node.ID,
		})
	}
}
