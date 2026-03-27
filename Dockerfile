# ---------- FRONTEND BUILD ----------
FROM node:20 AS frontend

WORKDIR /app/client
COPY client/package*.json ./
RUN npm install
COPY client .
RUN npm run build


# ---------- BACKEND BUILD ----------
FROM golang:1-bookworm AS backend

WORKDIR /app

# point to server folder
COPY server/go.mod server/go.sum ./
RUN go mod download

# copy server code
COPY server .

RUN go build -o run-app .


# ---------- FINAL IMAGE ----------
FROM debian:bookworm

WORKDIR /app

# copy Go binary
COPY --from=backend /app/run-app /usr/local/bin/

# copy built frontend
COPY --from=frontend /app/client/dist ./dist

CMD ["run-app"]