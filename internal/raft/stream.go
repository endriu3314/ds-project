package raft

import (
	"fmt"
	"net"
	"time"

	"github.com/hashicorp/raft"
)

type proxyStreamLayer struct {
	net.Listener
	advertise net.Addr
	dialVia   map[raft.ServerAddress]string
}

func (s *proxyStreamLayer) Dial(address raft.ServerAddress, timeout time.Duration) (net.Conn, error) {
	target, ok := s.dialVia[address]

	if !ok {
		return nil, fmt.Errorf("no proxy route for raft address %q", address)
	}

	return net.DialTimeout("tcp", target, timeout)
}

func (s *proxyStreamLayer) Addr() net.Addr {
	return s.advertise
}

type stringAddr string

func (a stringAddr) Network() string {
	return "tcp"
}

func (a stringAddr) String() string {
	return string(a)
}
