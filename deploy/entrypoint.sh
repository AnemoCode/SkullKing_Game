#!/usr/bin/env bash
# Starts one virtual display + game per player and serves both through noVNC.
set -euo pipefail

export XDG_RUNTIME_DIR=/tmp/runtime
mkdir -p -m 700 "$XDG_RUNTIME_DIR"
# Left over when the container is restarted rather than recreated.
rm -f /tmp/.X[12]-lock /tmp/.X11-unix/X[12] /tmp/tokens

# The game asks player 2 for player 1's IP. Both run in here, so it is ours.
ip="$(hostname -I | awk '{print $1}')"
sed "s/__SERVER_IP__/$ip/g" /opt/deploy/index.html > /srv/web/index.html

run_game() {
    # Closing the game window restarts it, so a seat can always be reset.
    while true; do
        skullking || echo "player $1: game exited with status $?"
        sleep 1
    done
}

for seat in 1 2; do
    Xvnc ":$seat" -rfbport "590$seat" -localhost -SecurityTypes None -AlwaysShared \
        -geometry 1024x768 -depth 24 -AcceptSetDesktopSize=0 &
    for _ in $(seq 50); do [ -S "/tmp/.X11-unix/X$seat" ] && break; sleep 0.1; done
    export DISPLAY=":$seat"
    openbox --config-file /opt/deploy/openbox.xml &
    # The game keeps its accounts and scratch files in the working directory.
    mkdir -p "/data/player$seat"
    (cd "/data/player$seat" && run_game "$seat") &
    echo "player$seat: 127.0.0.1:590$seat" >> /tmp/tokens
done

# The heartbeat keeps the reverse proxy from dropping a quiet connection.
websockify --web /srv/web --heartbeat 25 \
    --token-plugin TokenFile --token-source /tmp/tokens 8080 &

# If any part dies, stop: Docker restarts the container.
wait -n
exit 1
