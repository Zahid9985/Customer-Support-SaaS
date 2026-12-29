# IntelliSupport AI

<div align="center">

**Multi-tenant AI customer support, grounded by your knowledge base**

[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-087ea4?logo=react&logoColor=white)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma-4169e1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![AI](https://img.shields.io/badge/AI-Gemini%20%7C%20OpenAI-7c3aed)](https://ai.google.dev/)
[![License](https://img.shields.io/badge/license-TBD-lightgrey)](#license)

[Features](#features) · [Architecture](#architecture) · [Quick Start](#quick-start) · [API](#api-overview) · [Configuration](#environment-configuration)

</div>

---

IntelliSupport AI is a full-stack, multi-tenant customer support SaaS. It combines a React support workspace with an Express API, PostgreSQL persistence, retrieval-augmented generation (RAG), and provider-agnostic LLM orchestration.

Customers receive answers grounded in uploaded company documents, while support agents can use the live conversation workspace and approved AI tools for order and ticket workflows.

> [!NOTE]
> This repository is currently an application monorepo in active development. PostgreSQL 18 is the intended local database, and uploaded knowledge files are stored in local disk storage.

## Features

| Capability | Details |
|---|---|
| Multi-tenancy | Organization-scoped users, memberships, conversations, customers, documents, tickets, orders, and audit records |
| Authentication | Organization registration/login, JWT access tokens, refresh tokens, and role-based authorization |
| AI chat | Gemini or OpenAI provider support with configurable model and temperature |
| Knowledge grounding | PDF, DOCX, and TXT ingestion, text chunking, embeddings, and relevant-context retrieval |
| Tool calling | Allowlisted AI tools for order lookup and support-ticket creation |
| Agent workspace | Protected React dashboard for viewing conversations and sending agent messages |
| Real-time foundation | Socket.IO server setup for future live collaboration and message events |
| Audit trail | Audited knowledge uploads and deletions |
| API safeguards | Zod validation, Helmet security headers, CORS allowlisting, request IDs, and tenant checks |

## Architecture

```mermaid
flowchart LR
    Customer["Customer / Widget"] -->|HTTPS| React["React 19 SPA"]
    Agent["Support Agent"] -->|Browser| React
    React -->|REST /api/v1| API["Express API"]
    React -->|Socket.IO| Socket["Socket.IO Server"]

    API --> Auth["JWT Auth"]
    API --> Convos["Conversations"]
    API --> Knowledge["Knowledge Service"]
    API --> Orchestrator["AI Orchestrator"]

    Auth --> Prisma["Prisma ORM"]
    Convos --> Prisma
    Knowledge --> Prisma
    Knowledge --> Ingestion["PDF / DOCX / TXT"]

    Orchestrator --> LLM["Gemini or OpenAI"]
    Orchestrator --> RAG["RAG Retrieval"]
    RAG --> Prisma
    Orchestrator --> Tools["Order Lookup / Ticket Tools"]
    Tools --> Prisma

    Prisma --> PostgreSQL[(PostgreSQL)]
```

### RAG and response flow

```mermaid
sequenceDiagram
    participant C as Customer
    participant API as Express API
    participant R as RAG Retriever
    participant D as PostgreSQL
    participant AI as Gemini / OpenAI
    participant T as AI Tools

    C->>API: Send chat message
    API->>D: Load tenant conversation history
    API->>R: Embed query and retrieve chunks
    R->>D: Search organization document chunks
    D-->>R: Ranked context
    R-->>API: Grounding context
    API->>AI: System prompt + history + context
    AI-->>API: Answer or tool call
    opt Tool call
        API->>T: Validate and execute allowlisted tool
        T->>D: Tenant-scoped read or create
        D-->>T: Verified result
        T-->>AI: Sanitized tool result
        AI-->>API: Final grounded answer
    end
    API->>D: Persist assistant message and usage
    API-->>C: Response
```

### Data model

```mermaid
erDiagram
    Organization ||--o{ OrganizationMembership : has
    User ||--o{ OrganizationMembership : belongs
    Organization ||--o{ Customer : contains
    Organization ||--o{ Conversation : contains
    Customer ||--o{ Conversation : starts
    Conversation ||--o{ Message : includes
    Customer ||--o{ Ticket : requests
    Customer ||--o{ Order : places
    Organization ||--o{ KnowledgeDocument : owns
    KnowledgeDocument ||--o{ DocumentChunk : contains
    Organization ||--o| AiConfiguration : configures
    Organization ||--o{ AiAction : records
    Organization ||--o{ AuditLog : records
```

## Tech Stack

### Frontend

- React 19
- React Router 7
- Vite 6
- Lucide React
- Fetch-based API client

### Backend

- Node.js
- Express 4
- Prisma 6
- PostgreSQL
- Socket.IO
- Zod
- JWT / bcrypt
- PDF, DOCX, and TXT document extraction

### AI

- Gemini provider
- OpenAI provider
- Mock provider
- Embedding generation
- Structured AI tool calls
- Tenant-isolated RAG retrieval

## Repository Structure

```text
AI-Customer-Support/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       # Database schema and seed entry point
│   │   └── seed.js             # Demo organization and order data
│   ├── src/
│   │   ├── ai/                 # LLM providers, orchestration, and tools
│   │   ├── middleware/         # Authentication, validation, and errors
│   │   ├── modules/            # Auth, organizations, conversations, knowledge
│   │   ├── rag/                # Extraction, chunking, embeddings, retrieval
│   │   ├── config/             # Environment and Prisma configuration
│   │   ├── app.js              # Express app and API routes
│   │   └── server.js           # HTTP and Socket.IO entry point
│   └── uploads/                # Local knowledge-file storage
├── frontend/
│   └── src/
│       ├── components/chat/    # Chat interface
│       ├── context/            # Authentication state
│       ├── pages/              # Login, registration, admin chat
│       ├── routes/             # Protected routing
│       └── services/           # API client
├── .env.example
└── README.md
```

## Quick Start

### Prerequisites

- Node.js 18+ (Node.js 20 LTS recommended)
- PostgreSQL 14+ (PostgreSQL 18 used in local development)
- npm
- A Gemini or OpenAI API key for live AI responses

### 1. Clone and install

```powershell
git clone https://github.com/Zahid9985/Customer-Support-SaaS.git
cd Customer-Support-SaaS

cd backend
npm install

cd ..\frontend
npm install
cd ..
```

### 2. Configure the backend

Copy the example file and create the backend environment file:

```powershell
Copy-Item .env.example backend/.env
```

Update `backend/.env`, especially `DATABASE_URL` and `GEMINI_API_KEY` or `OPENAI_API_KEY`. Do not commit real secrets.

### 3. Prepare PostgreSQL

Create a database named `AI-Customer-Support`, then apply the Prisma schema:

```powershell
cd backend
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
```

### 4. Start the application

Start the API:

```powershell
cd backend
npm run dev
```

In a second terminal, start the frontend:

```powershell
cd frontend
npm run dev
```

Open:

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:5000/api/v1 |
| Health check | http://localhost:5000/health |

## Demo Account

The seed script creates a demo organization and e-commerce orders.

| Field | Value |
|---|---|
| Organization slug | `demo-ecommerce` |
| Email | `demo-owner@example.com` |
| Password | `DemoPass123!` |

Seeded order references:

- `ORD-1001` - shipped
- `ORD-1002` - delivered
- `ORD-2001` - processing

## Environment Configuration

The backend reads environment variables from `backend/.env`.

| Variable | Required | Purpose |
|---|---:|---|
| `NODE_ENV` | No | Runtime environment |
| `PORT` | No | Backend port, default `5000` |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_SECRET` | Production | Access-token signing secret |
| `JWT_REFRESH_SECRET` | Production | Refresh-token signing secret |
| `JWT_EXPIRES_IN` | No | Access-token lifetime |
| `JWT_REFRESH_EXPIRES_IN` | No | Refresh-token lifetime |
| `LLM_PROVIDER` | No | `gemini`, `openai`, or `mock` |
| `GEMINI_API_KEY` | For Gemini | Google Gemini API key |
| `OPENAI_API_KEY` | For OpenAI | OpenAI API key |
| `DEFAULT_LLM_MODEL` | No | Default chat model |
| `EMBEDDING_MODEL` | No | Embedding model name |
| `FRONTEND_URL` | No | Frontend origin |
| `WIDGET_ALLOWED_ORIGINS` | No | Comma-separated CORS/Socket.IO origins |
| `REDIS_URL` | Optional | Reserved Redis connection setting |

Use long, random values for all JWT secrets outside local development.

## API Overview

All application routes use the `/api/v1` prefix.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/` | Public | API status |
| `POST` | `/auth/register` | Public | Register organization and owner |
| `POST` | `/auth/login` | Public | Login and create session |
| `POST` | `/auth/logout` | Authenticated | Revoke refresh session |
| `GET` | `/organizations/me` | Authenticated | Get organization and membership |
| `PATCH` | `/organizations/me` | Organization admin | Update organization |
| `GET` | `/conversations` | Authenticated | List tenant conversations |
| `POST` | `/conversations` | Authenticated | Create a conversation |
| `GET` | `/conversations/:id` | Authenticated | Get a tenant conversation |
| `GET` | `/conversations/:id/messages` | Authenticated | List conversation messages |
| `POST` | `/conversations/:id/messages` | Authenticated | Send customer or agent message |
| `POST` | `/knowledge/documents` | Organization admin | Upload and ingest knowledge |
| `GET` | `/knowledge/documents` | Authenticated | List knowledge documents |
| `DELETE` | `/knowledge/documents/:id` | Organization admin | Delete knowledge document |
| `GET` | `/health` | Public | Database-backed health probe |

## Knowledge Base Upload

Supported formats:

- PDF - `.pdf`
- Microsoft Word - `.docx`
- Plain text - `.txt`
- Maximum file size - 10 MB

Uploads are organization-scoped and are extracted, chunked, embedded, and persisted by the backend. The current document storage implementation uses local disk storage under `backend/uploads/<organization-id>/`.

## Available AI Tools

| Tool | Purpose |
|---|---|
| `get_order_status` | Retrieve an order belonging to the conversation customer |
| `create_support_ticket` | Create a support ticket for the conversation customer |

Tools are allowlisted, schema-validated, tenant-scoped, and logged in `AiAction` records.

## Security

- Password hashing with bcrypt
- JWT access and refresh-token authentication
- Organization membership-derived tenant context
- Role checks for organization administration
- Zod request validation
- Helmet HTTP headers
- CORS origin allowlisting
- Request ID middleware
- Organization-scoped database queries
- Idempotent message handling using optional client message IDs
- Customer ownership checks before AI tool execution

> [!IMPORTANT]
> Before deploying publicly, rotate every secret, restrict CORS origins, configure HTTPS, review file-storage controls, and add rate limiting appropriate to your infrastructure.

## Development

```powershell
# Backend
cd backend
npm run dev
npm run prisma:generate
npm run prisma:studio

# Frontend
cd frontend
npm run dev
npm run build
npm run preview
```

## Production Notes

- Build the frontend with `npm run build`.
- Serve the frontend through a static host or reverse proxy.
- Proxy `/api` and `/socket.io` traffic to the backend.
- Set production database and JWT secrets.
- Configure HTTPS and trusted CORS origins.
- Replace local uploads with object storage before horizontal scaling.
- Replace direct startup ingestion with a durable document-processing queue for high volume.
- Enable pgvector and vector indexes when PostgreSQL vector support is available.

## Roadmap

- [ ] Embedded widget distribution
- [ ] Live Socket.IO conversation events
- [ ] Redis-backed caching and session infrastructure
- [ ] S3-compatible object storage
- [ ] pgvector-based similarity search
- [ ] Ticket and agent assignment UI
- [ ] Conversation analytics
- [ ] Automated tests and CI/CD
- [ ] Docker Compose development environment

## Contributing

1. Create a focused feature branch.
2. Follow the existing module structure under `backend/src/modules`.
3. Keep database changes in `backend/prisma/schema.prisma`.
4. Keep tenant boundaries explicit in service and tool code.
5. Run the smallest relevant build or validation before opening a pull request.

## License

License has not yet been specified. Add a `LICENSE` file before distributing the project.
