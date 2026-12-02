.PHONY: all build dev dev-backend dev-frontend serve start run test clean desktop build-desktop desktop-prototype build-desktop-prototype

VERSION ?= $(shell git describe --tags --always 2>/dev/null || echo "v1.2.0")
LDFLAGS := -X "locfin/internal/updater.CurrentVersion=$(VERSION)"

# Build production frontend and single standalone Go binary
all: build

build:
	@echo "📦 Building React frontend..."
	@cd frontend && pnpm build
	@echo "🔨 Building Go binary with embedded frontend..."
	@CGO_ENABLED=0 go build -ldflags="$(LDFLAGS)" -o locfin ./cmd/server/main.go
	@echo "✅ Single binary build complete: ./locfin"

# Build frontend and start the Go server in one command
dev:
	@echo "📦 Building React frontend..."
	@cd frontend && pnpm build
	@echo "🚀 Starting Go server on http://127.0.0.1:8090..."
	@go run ./cmd/server/main.go -port 8090 -db ./locfin.db

serve: dev
start: dev

# Run backend only (without rebuilding frontend)
dev-backend:
	@echo "🚀 Starting Go backend on http://127.0.0.1:8090..."
	@go run ./cmd/server/main.go -port 8090 -db ./locfin.db

# Run frontend in dev mode with hot reload (listening on :5173 with proxy to :8090)
dev-frontend:
	@echo "⚡ Starting Vite dev server on http://localhost:5173..."
	@cd frontend && pnpm dev

# Run standalone single binary
run:
	@./locfin -port 8090 -db ./locfin.db -open

# Wails dependencies stay isolated; portable server builds remain CGO-free.
build-desktop:
	@cd frontend && pnpm build
	@VERSION="$(VERSION)" sh cmd/desktop/build.sh
	@VERSION="$(VERSION)" sh cmd/desktop/package-macos.sh

desktop: build-desktop
	@if [ "$$(uname -s)" = Darwin ]; then \
		"./dist/desktop/Locfin.app/Contents/MacOS/Locfin"; \
	elif [ -f ./dist/desktop/locfin-desktop.exe ]; then \
		./dist/desktop/locfin-desktop.exe; \
	else \
		./dist/desktop/locfin-desktop; \
	fi

# Compatibility aliases for the original feasibility command.
build-desktop-prototype: build-desktop
desktop-prototype: desktop

clean:
	@rm -f locfin
	@rm -rf frontend/dist
	@echo "🧹 Cleaned up build artifacts."
