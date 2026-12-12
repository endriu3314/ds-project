package raft

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/hashicorp/raft"
)

var (
	ErrorNoLeader = errors.New("no-leader")
	ErrorTimeout  = errors.New("timeout")
)

type Forwarder struct {
	node    *Node
	peers   map[string]string
	timeout time.Duration
	client  *http.Client
}

func NewForwarder(node *Node, peers map[string]string) *Forwarder {
	return &Forwarder{
		node:    node,
		peers:   peers,
		timeout: 5 * time.Second,
		client:  &http.Client{Timeout: 5 * time.Second},
	}
}

func (f *Forwarder) Submit(command Command) (Result, error) {
	if f.node.Raft.State() == raft.Leader {
		return f.applyAsLeader(command)
	}

	_, leaderId := f.node.Raft.LeaderWithID()
	if leaderId == "" {
		return Result{}, ErrorNoLeader
	}

	address, ok := f.peers[string(leaderId)]
	if !ok {
		return Result{}, fmt.Errorf("no address for leader %s", leaderId)
	}

	return f.forward(address, command)
}

func (f *Forwarder) applyAsLeader(command Command) (Result, error) {
	result, error := f.node.Apply(command, f.timeout)

	switch {
	case error == nil:
		return result, nil
	case errors.Is(error, raft.ErrNotLeader), errors.Is(error, raft.ErrEnqueueTimeout):
		return Result{}, ErrorNoLeader
	default:
		return Result{}, ErrorTimeout
	}
}

func (f *Forwarder) forward(address string, command Command) (Result, error) {
	body, err := json.Marshal(command)
	if err != nil {
		return Result{}, err
	}

	response, err := f.client.Post("http://"+address+"/peer/raft/forward", "application/json", bytes.NewReader(body))
	if err != nil {
		return Result{}, ErrorTimeout
	}
	defer response.Body.Close()

	if response.StatusCode == http.StatusOK {
		var r Result
		if err := json.NewDecoder(response.Body).Decode(&r); err != nil {
			return Result{}, err
		}
		return r, nil
	}

	return Result{}, ErrorTimeout
}

func (f *Forwarder) PeerApplyHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "POST only", http.StatusMethodNotAllowed)
		return
	}

	var command Command
	if err := json.NewDecoder(r.Body).Decode(&command); err != nil {
		http.Error(w, "bad body", http.StatusBadRequest)
		return
	}

	result, err := f.applyAsLeader(command)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(result)
}

func (f *Forwarder) NaiveBook(seat, user string, gap time.Duration) (Result, error) {
	read, err := f.Submit(Command{Operation: OpRead})
	if err != nil {
		return Result{}, err
	}
	if owner := read.Seats[seat].Owner; owner != "" {
		return Result{
			Status:  "taken",
			Seat:    seat,
			Owner:   owner,
			Version: read.Seats[seat].Version,
			Term:    read.Term,
			Index:   read.Index,
		}, nil
	}

	time.Sleep(gap)

	return f.Submit(Command{
		Operation: OpSet,
		Seat:      seat,
		User:      user,
	})
}
