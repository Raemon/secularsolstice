#!/bin/sh
# Install the egress firewall, then drop to the node user with no capabilities, so the server (and any Scheme a
# LilyPond file runs) can neither reach the network nor remove the firewall. Refuses to start if the firewall fails.
set -e
nft -f /app/egress.nft
exec env HOME=/home/node setpriv --reuid=node --regid=node --init-groups --no-new-privs \
  --inh-caps=-all --bounding-set=-all node /app/server.js
