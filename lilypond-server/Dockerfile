FROM node:20-slim

# Install LilyPond, MuseScore, and required dependencies
# MuseScore needs xvfb for headless rendering; nftables walls off the network (see entrypoint.sh)
RUN apt-get update && \
    apt-get install -y lilypond fonts-freefont-ttf musescore3 xvfb nftables && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install --production

COPY server.js egress.nft entrypoint.sh ./

EXPOSE 3001

# Starts as root only to install the firewall, then runs the server as the unprivileged node user
ENTRYPOINT ["/bin/sh", "/app/entrypoint.sh"]
