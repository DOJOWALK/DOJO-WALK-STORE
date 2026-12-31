# API Gateway

## Current implementation

The initial low-cost API Gateway is implemented as same-origin Next.js Route Handlers in Store Web:

- `GET /api/v1/catalog/apps`
- `GET /api/v1/catalog/apps/:slug`

The handlers validate incoming query parameters, generate request IDs, return consistent JSON envelopes and prevent database credentials from reaching the browser. The catalogue adapter is server-only.

## Gateway responsibilities

- Validate request shape and allowed filters.
- Apply request size and rate limits when the deployment gateway is configured.
- Authenticate protected requests and pass verified identity context to services.
- Route requests to the owning service.
- Normalize errors and attach request IDs.
- Never accept client-supplied role claims as authorization.

This is a modular deployment boundary, not a claim that each service is already independently deployed. Extract the gateway to its own Worker/Edge Function when traffic, security isolation or operational needs justify it.
