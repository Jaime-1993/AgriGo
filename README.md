# 🌾 AgriGo – Agricultural Service Management Platform

![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)  
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)  
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)  
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)  
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)  
![Deploy on Netlify](https://img.shields.io/badge/Netlify-00C7B7?logo=netlify&logoColor=white)  
![Backend on Render](https://img.shields.io/badge/Render-46E3B7?logo=render&logoColor=white)  
![Database on Neon](https://img.shields.io/badge/Neon-00E5FF?logo=neon&logoColor=white)

> **Full‑stack operational management system for agricultural service companies.**  
> _Final Year Project – 19/20 grade (University Aberta, Portugal)._

## 📌 Overview

**AgriGo** is a production‑ready web platform that digitises the entire lifecycle of agricultural services – from client requests and budgeting to field execution and profitability analysis.

Many agricultural service providers still rely on paper, spreadsheets, and informal messaging to manage orders, teams, equipment, and field records. AgriGo replaces this chaos with a centralised, audit‑able system that gives every stakeholder (client, field worker, and administrator) the tools they need – all in one place.

The platform was validated with real users and achieved a **SUS score of 79.17** (_Good_ usability rating). It is currently hosted on free cloud infrastructure (Netlify + Render) with a persistent PostgreSQL database on **Neon** (no monthly expiry).

## 🚀 Live Demo

🔗 **[https://agrigo-uab.netlify.app](https://agrigo-uab.netlify.app)**

Try it immediately with these test credentials:

| Role              | Email                 | Password     |
| ----------------- | --------------------- | ------------ |
| **Administrator** | `admin@agrigo.pt`     | `admin123`   |
| **Client**        | `antonio@example.com` | `antonio`    |
| **Field Worker**  | `joao@agrigo.pt`      | `urYpurbL1W` |

> **Note**: Because the backend runs on Render’s free tier, the first request after inactivity may take **30–60 seconds** (cold start). Subsequent requests are fast (<1s).

## 🎯 Key Features

### 👤 Client (Farmer)

- Self‑registration & JWT‑based login.
- Create service requests with:
  - Catalogue service selection (with quantities in m²).
  - Preferred start date.
  - **Interactive map** (Leaflet/OSM) for precise geolocation.
- **Visual timeline** to track service status: `Pending → Budgeted → Scheduled → In Progress → Completed`.
- View **"before/after" photos** and anomaly reports for each task.
- Review and **approve/reject budgets** (supports **multi‑version** budget history).
- Rate completed services using **star‑based criteria** (punctuality, quality, professionalism, etc.).

### 👨‍🌾 Field Worker

- Login (credentials assigned by administrator).
- **Service of the Day** – prioritises the oldest or overdue service, showing location, equipment, and task details.
- **Task execution tracking**:
  - Start/end each task with optional photos (auto‑compressed to ~1MB/1200px).
  - Log **breaks** (lunch, snack, rest) – effective hours are automatically calculated (break time deducted).
  - Report **anomalies** (mandatory justification + optional photo).
  - Register **consumable usage** (stock automatically updated).
- View **upcoming services** for personal planning.

### 🧑‍💼 Administrator (Backoffice)

- **Central dashboard** with key metrics:
  - Pending orders, budgets awaiting approval, services to schedule, active services, and anomaly alerts.
- **Order management** with budget creation supporting **versioning and full state history**.
- **Smart scheduling** – allocate workers, equipment, and consumables with **automatic conflict validation** (stock, equipment availability, worker overbooking).
- **Catalogue management** (CRUD):
  - Parameterised services & tasks.
  - Equipment, consumables, and evaluation items.
  - All with dependency checks (prevent deletion of used items).
- **Staff management** – create workers with temporary passwords, edit, reset passwords, safe deletion.
- **Inventory module** – receive purchase orders, adjust stock (surplus/shortage), view movement history.
- **Management reports** (date‑filterable):
  - Profitability by service and by client.
  - Operational efficiency by task and by service (breaks deducted).
  - Top consumables by usage.
  - Archived order statistics.

## 🛠️ Tech Stack

### Frontend

- **React 19** (Vite bundler)
- **React Router DOM v7** (SPA navigation)
- **TailwindCSS 3** (mobile‑first, responsive)
- **Leaflet / OpenStreetMap** (geolocation)
- **Axios** (automatic JWT interceptor)
- **browser-image-compression** (image optimisation before upload)

### Backend

- **Node.js 22** + **Express 5**
- **JWT** (stateless authentication)
- **bcrypt** (password hashing)
- **PostgreSQL** (via `pg` driver)
- **Cloudinary SDK** (image storage & delivery)
- **Multer** (upload middleware bridge to Base64)
- **Morgan** (HTTP logging)
- **Dotenv** (environment variables)

### Infrastructure

- **Frontend**: Netlify (continuous deployment)
- **Backend**: Render (Node.js service)
- **Database**: Neon (serverless PostgreSQL – migrated in July 2026 for permanent persistence)

## 🏗️ System Architecture

The system follows a standard three‑tier client‑server architecture with external specialised services:

```
┌─────────────────┐      ┌─────────────────────────────────────────────────┐
│   Frontend      │      │                Backend (Node.js)               │
│   (React SPA)   │─────▶│  REST API (Express)                            │
│   Netlify       │◀─────│  • Authentication (JWT)                        │
│                 │      │  • Business logic (Orders, Tasks, Stock)       │
└─────────────────┘      │  • Cloudinary integration                      │
         │               └───────────────────┬─────────────────────────────┘
         │                                   │
         ▼                                   ▼
┌─────────────────┐              ┌─────────────────────────────────────────┐
│  Leaflet/OSM    │              │         PostgreSQL (Neon)               │
│  (Maps)         │              │         23 normalised tables            │
└─────────────────┘              └─────────────────────────────────────────┘
                                               │
                                               ▼
                                     ┌─────────────────────────────────────┐
                                     │   Cloudinary                        │
                                     │   (Image Storage)                   │
                                     └─────────────────────────────────────┘
```

**Critical architecture decision**: The data model evolved from 27 to **23 tables** by centralising resource allocation (workers, equipment, consumables) at the **task level**. This improved granularity, normalisation, and operational efficiency – enabling precise cost control for each service.

## 📦 Local Setup

### Prerequisites

- Node.js (22+)
- npm or yarn
- Accounts on [Neon](https://neon.tech) (database) and [Cloudinary](https://cloudinary.com) (images).

### 1. Clone the repository

```bash
git clone https://github.com/Jaime-1993/AgriGo.git
cd AgriGo
```

### 2. Backend setup

```bash
cd backend
cp .env.example .env
```

Edit `.env` with your credentials:

```env
PORT=5000
DATABASE_URL=postgresql://user:password@ep-xxxx.neon.tech/dbname?sslmode=require
JWT_SECRET=your_strong_secret_key
CLOUDINARY_URL=cloudinary://api_key:api_secret@cloud_name
```

Install dependencies and start:

```bash
npm install
node server.js
```

API will be available at `http://localhost:5000`.

### 3. Frontend setup

```bash
cd ../frontend
cp .env.example .env
```

Edit `.env` to point to your backend:

```env
VITE_API_URL=http://localhost:5000
```

Install and run:

```bash
npm install
npm run dev
```

React app will be available at `http://localhost:5173`.

## 🗄️ Database Schema

The PostgreSQL database has **23 tables**, fully normalised, hosted permanently on **Neon** (no monthly expiry).

**Core entities**:

- `cliente`, `funcionario`, `administrador`
- `pedido`, `pedido_servico`
- `orcamento`, `versao_orcamento`, `orcamento_servico`, `orcamento_estado`
- `servico`, `tarefa_servico` (central resource allocation)
- `pausa`, `anomalia`, `tarefa_consumivel`
- `consumivel`, `movimento_stock`
- `equipamento`, `item_avaliacao`, `avaliacao`, `avaliacao_item`

## 📊 API & Testing

The REST API is fully documented.

A comprehensive Postman collection with **23 requests** covering all essential flows (authentication, orders, budgets, tasks, anomalies, reports) is available. All tests pass successfully.

## 🔮 Roadmap (Future Work)

While the MVP is fully functional and validated, these improvements would elevate it to a commercial product:

- **Automated notifications** (email / in‑app) for status changes.
- **Invoice and service sheet generation** (PDF).
- **Report export** (CSV/Excel).
- **Native mobile app** (React Native / Flutter) for field workers with **offline support**.
- **Integration with agricultural machinery** (Agrirouter protocol) for automated work logging.
- **Stock consumption forecasting** based on historical usage.

## 📄 License

This project is licensed under the MIT License – see the [LICENSE](LICENSE) file for details.

**Developed by [Jaime Mendonça**](https://github.com/Jaime-1993) – BSc in Computer Engineering (University Aberta, Portugal) 🎓
