package raft

import (
	"encoding/json"
	"fmt"
	"net"
	"os"
	"strconv"
	"time"

	"github.com/hashicorp/raft"
)

type Peer struct {
	RaftAddress string
	DialAddress string
}

type Config struct {
	ID          string
	BindAddress string
	Advertise   string
	Peers       map[string]Peer
	StartNode   bool
}

type Node struct {
	ID        string
	Raft      *raft.Raft
	FSM       *SeatFSM
	transport *raft.NetworkTransport
}

func NewNode(cfg Config) (*Node, error) {
	raft_config := raft.DefaultConfig()
	raft_config.LocalID = raft.ServerID(cfg.ID)

	raft_config.LogOutput = os.Stderr
	raft_config.LogLevel = "INFO"

	raft_config.HeartbeatTimeout = 500 * time.Millisecond
	raft_config.ElectionTimeout = 1 * time.Second
	raft_config.LeaderLeaseTimeout = 500 * time.Millisecond

	ln, err := net.Listen("tcp", cfg.BindAddress)
	if err != nil {
		return nil, err
	}

	dialVia := map[raft.ServerAddress]string{}
	for _, p := range cfg.Peers {
		dialVia[raft.ServerAddress(p.RaftAddress)] = p.DialAddress
	}

	stream := &proxyStreamLayer{
		Listener:  ln,
		advertise: stringAddr(cfg.Advertise),
		dialVia:   dialVia,
	}

	transport := raft.NewNetworkTransport(stream, 3, 2*time.Second, os.Stderr)

	logs := raft.NewInmemStore()
	snaps := raft.NewInmemSnapshotStore()

	fsm := NewSeatFSM()

	r, err := raft.NewRaft(raft_config, fsm, logs, logs, snaps, transport)
	if err != nil {
		transport.Close()
		return nil, err
	}

	if cfg.StartNode {
		bootstrapCluster(cfg, r)
	}

	return &Node{
		ID:        cfg.ID,
		Raft:      r,
		FSM:       fsm,
		transport: transport,
	}, nil
}

func bootstrapCluster(cfg Config, r *raft.Raft) error {
	servers := []raft.Server{{ID: raft.ServerID(cfg.ID), Address: raft.ServerAddress(cfg.Advertise)}}

	for id, p := range cfg.Peers {
		servers = append(servers, raft.Server{ID: raft.ServerID(id), Address: raft.ServerAddress(p.RaftAddress)})
	}

	err := r.BootstrapCluster(raft.Configuration{
		Servers: servers,
	}).Error()

	if err != nil && err != raft.ErrCantBootstrap {
		return err
	}

	return nil
}

func (n *Node) Apply(cmd Command, timeout time.Duration) (Result, error) {
	data, err := json.Marshal(cmd)
	if err != nil {
		return Result{}, err
	}

	f := n.Raft.Apply(data, timeout)
	if err := f.Error(); err != nil {
		return Result{}, err
	}

	res, ok := f.Response().(Result)
	if !ok {
		return Result{}, fmt.Errorf("unexpected FSM response %T", f.Response())
	}

	return res, nil
}

func (n *Node) Shutdown() {
	n.Raft.Shutdown().Error()
	n.transport.Close()
}

type RaftStatus struct {
	State        string `json:"state"`
	Term         uint64 `json:"term"`
	LeaderID     string `json:"leaderId"`
	CommitIndex  uint64 `json:"commitIndex"`
	AppliedIndex uint64 `json:"appliedIndex"`
}

func (n *Node) Status() RaftStatus {
	_, leaderID := n.Raft.LeaderWithID()
	stats := n.Raft.Stats()
	term, _ := strconv.ParseUint(stats["term"], 10, 64)
	commit, _ := strconv.ParseUint(stats["commit_index"], 10, 64)
	return RaftStatus{
		State:        n.Raft.State().String(),
		Term:         term,
		LeaderID:     string(leaderID),
		CommitIndex:  commit,
		AppliedIndex: n.Raft.AppliedIndex(),
	}
}
