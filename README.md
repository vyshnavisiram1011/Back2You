# Back2You — AI-Powered Campus Lost & Found

Back2You is a 24-hour hackathon MVP that matches lost and found campus items, prevents fraudulent claims through dynamic zero-leak ownership challenge questions, and coordinates physical recovery via 6-digit pickup OTPs.

---

## 1. Project Structure

```
Back2You/
├── .env.example
├── .gitignore
├── package.json
├── README.md
├── server/
│   ├── package.json
│   ├── index.js          # Express REST API + multer memory upload
│   ├── store.js          # fs JSON store (server/data/db.json) + pre-seeded campus items
│   └── agents.js         # 4-stage Gemini 2.5 Flash pipeline + deterministic fallbacks
└── client/
    ├── package.json
    ├── index.html
    ├── vite.config.js    # Proxies /api -> http://localhost:3001
    ├── tailwind.config.js
    ├── postcss.config.js
    └── src/
        ├── main.jsx
        ├── index.css
        ├── api.js
        ├── App.jsx
        └── components/
            ├── ReportForm.jsx
            ├── TelemetryMatchBoard.jsx
            ├── OwnershipModal.jsx
            └── RecoveryPassModal.jsx
```

---

## 2. Quick Setup & Run Commands

1. **Configure environment (optional for fallback mode, recommended for live Gemini):**
   ```bash
   cp .env.example .env
   # Edit .env and set GEMINI_API_KEY=your_actual_key
   ```
   *(If `GEMINI_API_KEY` is omitted or rate-limited, Back2You automatically uses deterministic extraction, scoring, and challenge evaluation so the demo never crashes.)*

2. **Install all dependencies (root, server, client):**
   ```bash
   npm run install:all
   ```

3. **Start both servers in one command:**
   ```bash
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:3001`

---






### 1:35 – 2:00 | Recovery Pass & Physical Handoff
1. Click **"Open Recovery Pass & OTP →"**.
2. Show the 4-stage pipeline (`Reported` → `Matched` → `Verified` → `Recovered`), assigned campus desk (*Student Union Welcome Desk* or *Main Library Security Desk*), and 6-digit OTP.
3. Click **"Confirm Handoff"** to mark both items **`RECOVERED`** in `server/data/db.json`.
4. Click **"Reset Demo"** in the top-right header anytime to restore the clean pre-seeded state.
