# 🌊 IntelliResume — Enterprise AI Resume Analyzer & Semantic Recruitment Platform

AI-powered recruitment intelligence platform built using NLP, transformer embeddings, vector search, RAG pipelines, and modern SaaS architecture. IntelliResume enables semantic resume analysis, ATS optimization, intelligent job matching, recruiter analytics, and AI-powered career assistance. 

---

## ✨ Features

### 🤖 AI Resume Intelligence

* AI-powered ATS scoring and resume analysis
* Semantic resume-job matching using transformer embeddings
* Resume parsing with NLP pipelines
* Skill extraction and keyword analysis
* Resume strength analytics
* AI-generated improvement suggestions
* Resume summarization and optimization

### 🧠 RAG-Powered AI Career Assistant

* Conversational AI chatbot for career guidance
* Resume-aware contextual responses
* Job recommendation engine
* Skill gap analysis
* Interview question generation
* Career roadmap suggestions
* Semantic retrieval pipelines using vector search

### 📊 Analytics & Visualization

* ATS score visualizations
* Resume strength radar charts
* Skill match breakdowns
* Match history tracking
* Recruiter hiring analytics
* Candidate ranking dashboards
* Semantic similarity charts

### 👨‍💼 Recruiter Intelligence Portal

* AI candidate ranking
* Semantic candidate search
* Hiring funnel management
* Resume comparison tools
* Recruiter analytics dashboard
* Skill demand forecasting
* AI hiring summaries

### ⚡ Enterprise Features

* JWT authentication & role-based access
* Async distributed processing with Celery
* Real-time updates via WebSockets
* Vector database integration
* CI/CD pipelines
* Dockerized deployment
* Security hardening middleware
* Production-grade monitoring & logging

---

# 🏗️ Architecture

```text
┌──────────────────────────────────────────┐
│              React Frontend              │
│  Tailwind + Recharts + Framer Motion    │
│  Candidate Dashboard + Recruiter Portal │
└──────────────────┬───────────────────────┘
                   │ HTTP / WebSockets
┌──────────────────▼───────────────────────┐
│             FastAPI Backend              │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │        Authentication Layer        │  │
│  └────────────────────────────────────┘  │
│                                          │
│  ┌──────────────┐  ┌─────────────────┐   │
│  │ NLP Pipeline │  │ ATS Engine      │   │
│  └──────┬───────┘  └────────┬────────┘   │
│         │                   │            │
│  ┌──────▼───────────────────▼────────┐   │
│  │ Semantic Matching & AI Services   │   │
│  └──────────────┬────────────────────┘   │
│                 │                        │
│      ┌──────────▼──────────┐             │
│      │   RAG Chatbot       │             │
│      │   Google Gemini     │             │
│      └──────────┬──────────┘             │
│                 │                        │
│      ┌──────────▼──────────┐             │
│      │ Qdrant Vector Store │             │
│      └─────────────────────┘             │
│                                          │
│  ┌────────────────────────────────────┐  │
│  │ Celery Workers + Redis Queue       │  │
│  └────────────────────────────────────┘  │
└──────────────────────────────────────────┘
```

---

# 🚀 Core AI Workflows

## Resume Analysis Pipeline

```text
Resume Upload
      ↓
PDF/DOCX Parsing
      ↓
NLP Preprocessing
      ↓
Skill Extraction
      ↓
ATS Scoring
      ↓
Transformer Embeddings
      ↓
Semantic Matching
      ↓
AI Recommendations
```

---

## RAG Pipeline

```text
User Query
     ↓
Embedding Generation
     ↓
Qdrant Vector Search
     ↓
Context Retrieval
     ↓
LLM Prompt Augmentation
     ↓
AI Response Generation
```

---

# 🔬 Tech Stack

| Component      | Technology                         |
| -------------- | ---------------------------------- |
| Frontend       | React, TypeScript, Tailwind CSS    |
| UI/Animations  | Framer Motion, Recharts, Shadcn UI |
| Backend        | FastAPI, Uvicorn                   |
| Database       | NeonDB (Serverless PostgreSQL)     |
| Vector DB      | Qdrant                             |
| AI/LLM         | Google Gemini (`google-genai`)     |
| NLP            | SpaCy, NLTK                        |
| Embeddings     | Sentence Transformers              |
| ML             | Scikit-learn                       |
| Async Tasks    | Celery, Redis                      |
| Authentication | JWT                                |
| DevOps         | Docker, GitHub Actions, Nginx      |
| Deployment     | Vercel, Railway, Neon              |

---

# 📁 Project Structure

```text
IntelliResume/
│
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── ai/
│   │   ├── rag/
│   │   ├── tasks/
│   │   ├── vector/
│   │   ├── middleware/
│   │   └── analytics/
│   │
│   ├── Dockerfile
│   ├── docker-compose.yml
│   ├── nginx.conf
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── layouts/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── context/
│   │   ├── routes/
│   │   └── utils/
│   │
│   ├── package.json
│   └── vite.config.ts
│
├── docs/
│   ├── architecture.md
│   ├── deployment.md
│   ├── api-reference.md
│   └── screenshots/
│
└── README.md
```

---

# ⚙️ Installation

## Clone Repository

```bash
git clone https://github.com/your-username/intelliresume-ai.git

cd intelliresume-ai
```

---

## Backend Setup

```bash
cd backend

python -m venv venv

source venv/bin/activate
# Windows:
# venv\Scripts\activate

pip install -r requirements.txt
```

---

## Frontend Setup

```bash
cd frontend

npm install

npm run dev
```

---

# 🔐 Environment Variables

Create `.env` inside backend:

```env
DATABASE_URL=postgresql://user:password@ep-your-neon-host.neon.tech/neondb?sslmode=require

JWT_SECRET_KEY=your_secret_key

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.8-flash

QDRANT_URL=your_qdrant_url

REDIS_URL=redis://localhost:6379

ENVIRONMENT=development
```

---

# 🐳 Docker Setup

## Run Complete Stack

```bash
docker-compose up --build
```

Services:

* FastAPI Backend
* PostgreSQL
* Redis
* Celery Workers
* Qdrant
* Nginx

---

# 🌐 API Documentation

After startup:

```text
http://localhost:8000/docs
```

Interactive Swagger UI available automatically via FastAPI.

---

# 🤖 AI Features

## ATS Optimization

* Resume-job similarity scoring
* Missing skills analysis
* Keyword optimization

## AI Career Assistant

Ask questions like:

* “How can I improve my ATS score?”
* “Recommend jobs based on my resume”
* “What skills should I learn for ML Engineer roles?”
* “Generate interview questions”

## Semantic Matching

* Transformer embeddings
* Cosine similarity
* Vector retrieval
* AI ranking workflows

---

# 📊 Analytics Dashboard

Includes:

* ATS score gauges
* Radar skill analysis
* Match progression tracking
* Recruiter hiring funnels
* Semantic ranking visualizations

---

# ⚡ Performance & Scalability

Implemented:

* Async background processing
* Celery distributed workers
* Redis caching
* Vector indexing
* WebSocket realtime updates
* Optimized semantic retrieval
* Database indexing

---

# 🔒 Security

Security features include:

* JWT authentication
* Role-based access control
* OWASP security headers
* Rate limiting
* Secure uploads
* Input sanitization
* Middleware-based protection
* Secure API validation

---

# 🚀 Deployment

| Service   | Platform        |
| --------- | --------------- |
| Frontend  | Vercel          |
| Backend   | Railway         |
| Database  | Neon PostgreSQL |
| Vector DB | Qdrant Cloud    |
| Redis     | Upstash         |

---

# 🏆 Highlights

✅ Enterprise-grade architecture
✅ AI-powered semantic search
✅ RAG chatbot integration
✅ Recruiter intelligence system
✅ Modern SaaS dashboard
✅ Vector database integration
✅ Async distributed processing
✅ Production-ready DevOps pipeline
✅ Full-stack AI engineering showcase


---

# 👨‍💻 Author

Developed as an advanced AI SaaS recruitment platform project showcasing:

* Full-stack engineering
* AI systems
* NLP
* RAG architectures
* Vector search
* DevOps
* Distributed systems

---

# 📄 License

This project is developed for educational, research, and portfolio purposes.
