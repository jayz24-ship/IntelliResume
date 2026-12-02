# System Architecture Design

## Core Principles
1. **Separation of Concerns**: Strictly divided `frontend` React layer targeting Edge execution and `backend` API layer managing domain models.
2. **Event-Driven Task Allocation**: Celery handles parsing pipelines and Vector integrations preventing blocking bottlenecks during simultaneous uploads.
3. **Retrieval-Augmented Data Handling**: AI mechanisms never invent scenarios; LLM contextual mappings operate strictly upon the Qdrant database payload extractions.

## Technology Quadrant
- **Execution Level**: Python 3.11, FastAPI (ASGI)
- **Data Persistence**: PostgreSQL 15, Neon Cloud
- **Vector Space Matrix**: Qdrant Edge
- **Caching & Brokers**: Redis Memory Arrays
- **Client Side**: React, Vite, TS, Shadcn UI overlays.

## Deployment Strategy
All microservices build natively out of Docker `docker-compose.yml`. Production triggers isolate specifically via `ci-cd.yml` utilizing standard Blue/Green deployment matrices over Vercel (Front) and Render (Back).

![Architecture Flow Placeholder - Update Post Deploy]
*(User requests route via NGINX Proxy -> Rate Limiter -> Auth Check -> FastAPI Worker -> Vector DB / Google Gemini / Celery -> WebSocket Response)*

## Security Perimeter
- OWASP Headers dynamically appended.
- Strict XSS / Rate Limiting middleware implementations.
- JWT Access token workflows.
