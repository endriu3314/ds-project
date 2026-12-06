package raft

import (
	"fmt"
	"strings"
)

func ParseRaftPeers(s string) (map[string]Peer, error) {
	peers := map[string]Peer{}
	if s == "" {
		return peers, nil
	}
	for _, item := range strings.Split(s, ",") {
		id, rest, ok1 := strings.Cut(item, "=")
		raftAddress, dialAddress, ok2 := strings.Cut(rest, "@")

		if !ok1 || !ok2 {
			return nil, fmt.Errorf("bad RAFT_PEERS")
		}

		peers[id] = Peer{RaftAddress: raftAddress, DialAddress: dialAddress}
	}
	return peers, nil
}
