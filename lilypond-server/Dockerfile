FROM node:20-slim

# Install LilyPond, MuseScore, and required dependencies
# MuseScore needs xvfb for headless rendering
RUN apt-get update && \
    apt-get install -y lilypond fonts-freefont-ttf musescore3 xvfb && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install --production

COPY server.js ./

# LilyPond input can run arbitrary Scheme: never as root
USER node

EXPOSE 3001

CMD ["node", "server.js"]
