IMAGE ?= ghcr.io/imranfarooq-dev/queueforgeclient
TAG ?= latest
NETWORK ?= edge

.PHONY: help build up down logs publish network clean

help:
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-10s\033[0m %s\n", $$1, $$2}'

network: ## Create the shared edge network if it is missing
	@scripts/ensure-network.sh $(NETWORK)

build: ## Build the Docker image locally
	@scripts/docker-build.sh $(IMAGE):$(TAG)

up: ## Build and start the client with docker compose on the edge network
	@scripts/compose-up.sh

down: ## Stop and remove the client containers
	docker compose down

logs: ## Follow the client container logs
	docker compose logs -f client

publish: ## Build and push the image to GHCR (:latest and :<sha>)
	@scripts/docker-publish.sh $(IMAGE) $(TAG)

clean: ## Remove the locally built image
	-docker image rm $(IMAGE):$(TAG)
