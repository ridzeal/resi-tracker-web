# Justfile for Resi Tracker Web

# Default target
default:
	@just --list

# Development
dev:
	@echo "Starting development server..."
	npm run dev

build:
	@echo "Building production bundle..."
	npm run build

start:
	@echo "Starting production server..."
	npm run start

lint:
	@echo "Running linter..."
	npm run lint

# Dependencies
install:
	@echo "Installing dependencies..."
	npm install

deps:install

# Playwright
playwright-install:
	@echo "Installing Playwright browsers..."
	npx playwright install chromium

pw-install:playwright-install

# Testing
test:
	@echo "Running tests..."
	npm run test

# Cleanup
clean:
	@echo "Cleaning build artifacts..."
	rm -rf .next node_modules

# Production
prod:build start

# Help
help:
	@just --list
