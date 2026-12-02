<div align="center">
  <img src="docs/screenshots/logo.png" alt="IntelliResume Logo" width="200" />
  <h1>IntelliResume 🚀</h1>
  <p><b>Enterprise-Grade AI Resume Recruitment & Analytics Platform</b></p>
  
  [![Python](https://img.shields.io/badge/Python-3.11-blue.svg)](https://www.python.org/)
  [![FastAPI](https://img.shields.io/badge/FastAPI-0.100.0-green.svg)](https://fastapi.tiangolo.com)
  [![Vite React](https://img.shields.io/badge/Vite_React-TS-yellow.svg)](https://vitejs.dev/)
  [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-blue.svg)](https://postgresql.org/)
  [![Qdrant](https://img.shields.io/badge/Qdrant-Vector_DB-red.svg)](https://qdrant.tech/)
  [![Docker](https://img.shields.io/badge/Docker-Ready-cyan.svg)](https://docker.com)
</div>

---

## 📖 Overview
IntelliResume is a state-of-the-art SaaS recruitment platform built for **Candidates and Recruiters**, fusing together deep AI integrations, automated RAG-based career chatbots, semantic vector search capabilities, and beautiful interface-driven analytics.

### Why IntelliResume?
Designed as a modern production prototype showcasing scalable micro-service capabilities:
* **Background Processing**: Heavy PDF ingestion and Transformer Embedding calculation runs asynchronously across Celery workers preventing UI locks.
* **Vector Architecture**: Replaced local generic matching with strict Qdrant-backed multidimensional cosine matching arrays.
* **AI Chat Integration**: LLM implementations tied directly into context-aware Resume Retrieval frameworks dynamically advising users on optimization steps and producing Mock Interview questions tailored uniquely to their weakest resume segments.

---

## 🌟 Core Features

### 🏢 Recruiter Portal
- **Candidate Explorer Matrix**: Instantly sift through top applicants via Semantic Similarity mapping.
- **AI Insight Engine**: Scans incoming resumes highlighting "High-Risk" candidate factors (e.g. Job bouncing velocity).
- **Automated Summaries**: Reduces 3-page resumes into 1-paragraph structured summaries using Google Gemini outputs.

### 👤 Candidate Experience
- **Interactive Recharts Dashboard**: Visually map AST rankings over time across gauge rings, radar sweeps, and skill-gap pie formulations.
- **Live WebSocket Polling**: Observe resume processing visually advancing seamlessly via Framer-Motion.
- **Career Assistant RAG Interface**: Direct dialogue access querying structural resume improvements.

---

## 🛠️ Technology Stack
* **Frontend**: React 18, Vite, Tailwind CSS (v4), Shadcn/UI Patterns, Framer Motion, Recharts.
* **Backend**: FastAPI, SQLAlchemy, Pydantic, Passlib, NeonDB (Serverless PostgreSQL).
* **AI/Data**: Google Gemini (`google-genai`), Qdrant Client, Scikit-learn (TF-IDF backup mechanisms), Spacy, NLTK.
* **DevOps**: Docker, Github Actions CI/CD pipeline, NGINX SSL Proxying.

---

## 🚀 Getting Started

### Local Cluster Initialization (Recommended)
1. Ensure Docker is running.
2. Initialize the platform configuration variables mapping your API keys:
   ```bash
   cp backend/.env.example backend/.env
   # Ensure GEMINI_API_KEY and DATABASE_URL (NeonDB) are populated.
   ```
3. Boot the environment utilizing multi-node composition:
   ```bash
   docker-compose -f docker-compose.prod.yml up --build -d
   ```

### Frontend Interactive Server
```bash
cd frontend
npm install
npm run dev
```

---

## 🔒 Security Posture
- Integrated robust OWASP security boundaries (`app/middleware/security.py`).
- Pre-configured `XSS-Protection`, `Strict-Transport-Security`, and tokenized `JWT` validations intercepting restricted backend namespaces automatically.

## 📡 Architecture Resources
See our comprehensive [architecture breakdown](docs/architecture.md) explaining the underlying execution mapping from FastAPI routing components deeply into internal Celery polling channels.

*(Animated Walkthrough / Demo Placeholder)*
