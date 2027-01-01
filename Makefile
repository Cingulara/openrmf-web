VERSION ?= 1.15.00
NAME ?= "openrmf-web"
AUTHOR ?= "Dale Bingham"
NO_CACHE ?= true
DOCKERHUB_ACCOUNT ?= cingulara
  
.PHONY: build docker latest run stop clean version dockerhub

docker: 
	docker build -f Dockerfile -t $(NAME)\:$(VERSION) --no-cache=$(NO_CACHE) .
	docker build -f Dockerfile.privileged -t $(NAME)\:$(VERSION)-privileged --no-cache=$(NO_CACHE) .

latest: 
	docker build -f Dockerfile -t $(NAME)\:latest --no-cache=$(NO_CACHE) .
	docker tag $(NAME)\:latest ${DOCKERHUB_ACCOUNT}\/$(NAME)\:latest
	docker push ${DOCKERHUB_ACCOUNT}\/$(NAME)\:latest

version:
	@echo ${VERSION}

dockerhub:
	docker buildx build --platform linux/amd64,linux/arm64 --no-cache=$(NO_CACHE) -t docker.io/${DOCKERHUB_ACCOUNT}\/$(NAME):$(VERSION) --push .
	docker buildx build -f Dockerfile.privileged --platform linux/amd64,linux/arm64 --no-cache=$(NO_CACHE) -t docker.io/${DOCKERHUB_ACCOUNT}\/$(NAME):$(VERSION)-privileged --push .

DEFAULT: latest