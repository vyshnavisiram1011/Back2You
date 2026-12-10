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

## 3. 2-Minute Live Demo Script

### 0:00 – 0:25 | Pre-Seeded Campus Overview
- Open `http://localhost:5173`.
- Point out the **Back2You Multi-Agent Telemetry** feed and **High-Confidence Matches** board, pre-seeded with realistic campus items (AirPods Pro, MacBook Charger, Hydro Flask, Fossil Wallet, Student ID, Linear Algebra Textbook).
- Note the **`locked hidden cue(s) sealed`** badge on Found items—private details are kept server-side and never exposed to the browser.

### 0:25 – 0:55 | Live Lost-Item Reporting & Spatial-Temporal Matching
1. Click **"Load Sample Lost"** in the left form (loads a *Brown Leather Bifold Wallet (Fossil)* lost at *Student Union* ~95 minutes ago).
2. *(Optional)* Attach any wallet photo and click **"AI Auto-Fill"** to show multimodal extraction.
3. Click **"Submit & Run Agent Pipeline"**.
4. Show the live telemetry logs updating as **Agent 1 (Vision & Metadata)** extracts tags and **Agent 2 (Spatial-Temporal Matching)** scores the new report against the pre-seeded Found wallet (`Student Union`, Found after Lost) and flags a **90%+ match**.

### 0:55 – 1:35 | Anti-Fraud Challenge Questions (`REJECTED` -> `VERIFIED`)
1. On the newly matched wallet (or the pre-seeded **94% AirPods Pro** match), click **"Verify Ownership"**.
2. **Fraud Attempt Demo:** Enter generic wrong answers (e.g., `"black case"` / `"no stickers"`) and submit -> **Agent 3 (Ownership Gatekeeper)** returns **`REJECTED`** with an explanation.
3. **True Owner Demo:** Re-submit with real details:
   - *For the Fossil Wallet:* `"Yellow Metro transit card and coffee punch card"`, `"Polaroid of a golden retriever"`, `"7741"`.
   - *For the AirPods Pro:* `"Blue cat paw sticker inside the case"`, `"Initials M.K. inside the lid"`, `"Maya"`.
4. Gatekeeper returns **`VERIFIED`**, and **Agent 4 (Recovery Coordinator)** immediately issues a **6-digit pickup OTP** and assigns the campus desk.

### 1:35 – 2:00 | Recovery Pass & Physical Handoff
1. Click **"Open Recovery Pass & OTP →"**.
2. Show the 4-stage pipeline (`Reported` → `Matched` → `Verified` → `Recovered`), assigned campus desk (*Student Union Welcome Desk* or *Main Library Security Desk*), and 6-digit OTP.
3. Click **"Confirm Handoff"** to mark both items **`RECOVERED`** in `server/data/db.json`.
4. Click **"Reset Demo"** in the top-right header anytime to restore the clean pre-seeded state.
