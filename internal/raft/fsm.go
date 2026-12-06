package raft

import (
	"encoding/json"
	"io"
	"sync"

	"github.com/hashicorp/raft"
)

const (
	OpBook    = "book_seat"
	OpSet     = "set_seat" // UNSAFE
	OpRelease = "release_seat"
	OpRead    = "read"
)

type Command struct {
	Operation string `json:"operation"`
	Seat      string `json:"seat"`
	User      string `json:"user"`
	RequestID string `json:"request_id"`
}

type Seat struct {
	Owner   string `json:"owner"`
	Version uint   `json:"version"`
}

type Result struct {
	Status  string          `json:"status"`
	Seat    string          `json:"seat"`
	Owner   string          `json:"owner"`
	Version uint            `json:"version"`
	Seats   map[string]Seat `json:"seats"`

	Error     string `json:"error"`
	Term      uint64 `json:"term"`
	Index     uint64 `json:"index"`
	Duplicate bool   `json:"duplicate"`
}

type SeatFSM struct {
	mu    sync.Mutex
	seats map[string]Seat
	seen  map[string]Result
}

func NewSeatFSM() *SeatFSM {
	return &SeatFSM{
		seats: map[string]Seat{},
		seen:  map[string]Result{},
	}
}

func (f *SeatFSM) Apply(log *raft.Log) interface{} {
	var cmd Command
	if err := json.Unmarshal(log.Data, &cmd); err != nil {
		return Result{
			Status: "error",
			Error:  "bad command: " + err.Error(),
			Term:   log.Term,
			Index:  log.Index,
		}
	}

	f.mu.Lock()
	defer f.mu.Unlock()

	dedupe := cmd.RequestID != "" && cmd.Operation != OpRead
	if dedupe {
		if r, ok := f.seen[cmd.RequestID]; ok {
			r.Duplicate = true
			return r
		}
	}

	r := Result{
		Seat:  cmd.Seat,
		Term:  log.Term,
		Index: log.Index,
	}
	cur := f.seats[cmd.Seat]

	switch cmd.Operation {
	case OpBook:
		if cur.Owner == "" {
			cur = Seat{Owner: cmd.User, Version: cur.Version + 1}
			f.seats[cmd.Seat] = cur
			r.Status = "ok"
		} else {
			r.Status = "taken"
		}
	case OpSet:
		cur = Seat{Owner: cmd.User, Version: cur.Version + 1}
		f.seats[cmd.Seat] = cur
		r.Status = "ok"
	case OpRelease:
		cur = Seat{Owner: "", Version: cur.Version + 1}
		f.seats[cmd.Seat] = cur
		r.Status = "ok"
	case OpRead:
		out := make(map[string]Seat, len(f.seats))
		for k, v := range f.seats {
			out[k] = v
		}
		r.Seats = out
		r.Status = "ok"
	default:
		r.Status = "error"
		r.Error = "unknown op: " + cmd.Operation
	}

	r.Owner, r.Version = cur.Owner, cur.Version
	if dedupe {
		f.seen[cmd.RequestID] = r
	}

	return r
}

func (f *SeatFSM) Restore(snapshot io.ReadCloser) error {
	defer snapshot.Close()

	var st fsmState
	if err := json.NewDecoder(snapshot).Decode(&st); err != nil {
		return err
	}

	if st.Seats == nil {
		st.Seats = map[string]Seat{}
	}

	if st.Seen == nil {
		st.Seen = map[string]Result{}
	}

	f.mu.Lock()
	f.seats, f.seen = st.Seats, st.Seen
	f.mu.Unlock()

	return nil
}

type fsmState struct {
	Seats map[string]Seat   `json:"seats"`
	Seen  map[string]Result `json:"seen"`
}

type seatSnapshot struct{ state fsmState }

func (f *SeatFSM) Snapshot() (raft.FSMSnapshot, error) {
	f.mu.Lock()
	defer f.mu.Unlock()

	st := fsmState{
		Seats: make(map[string]Seat, len(f.seats)),
		Seen:  make(map[string]Result, len(f.seen)),
	}

	for k, v := range f.seats {
		st.Seats[k] = v
	}

	for k, v := range f.seen {
		st.Seen[k] = v
	}

	return &seatSnapshot{state: st}, nil
}

func (s *seatSnapshot) Persist(sink raft.SnapshotSink) error {
	if err := json.NewEncoder(sink).Encode(s.state); err != nil {
		sink.Cancel()
		return err
	}
	return sink.Close()
}

func (s *seatSnapshot) Release() {}

var _ raft.FSM = (*SeatFSM)(nil)

func (f *SeatFSM) LocalSeats() map[string]Seat {
	f.mu.Lock()
	defer f.mu.Unlock()

	out := make(map[string]Seat, len(f.seats))
	for k, v := range f.seats {
		out[k] = v
	}
	return out
}
