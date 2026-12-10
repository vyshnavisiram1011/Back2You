import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import multer from "multer";
import {
  readDb,
  writeDb,
  resetDb,
  getClientSnapshot,
  sanitizeItemForClient,
} from "./store.js";
import {
  createLog,
  runVisionMetadataAgent,
  runSpatialTemporalMatchingAgent,
  generateChallengeQuestions,
  evaluateOwnershipClaim,
  issueRecoveryPass,
} from "./agents.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from project root first, then server/.env if present
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, ".env") });

const app = express();
const PORT = Number(process.env.PORT) || 3001;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
});

app.use(cors());
app.use(express.json({ limit: "4mb" }));

function appendLogs(db, newLogs) {
  db.telemetryLogs = [...newLogs, ...(db.telemetryLogs || [])].slice(0, 50);
}

function getAiStatus() {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  return {
    configured: Boolean(key && key !== "your_gemini_api_key_here"),
    model: "gemini-2.5-flash",
  };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, ai: getAiStatus() });
});

app.get("/api/items", (_req, res) => {
  const db = readDb();
  res.json({
    ...getClientSnapshot(db),
    ai: getAiStatus(),
  });
});

app.post("/api/analyze-preview", upload.single("image"), async (req, res) => {
  try {
    const { type = "LOST", title = "", description = "", location = "", timestamp = "", hiddenNotes = "" } =
      req.body || {};

    const result = await runVisionMetadataAgent({
      type: type.toUpperCase() === "FOUND" ? "FOUND" : "LOST",
      title,
      description,
      location,
      timestamp,
      hiddenNotes,
      imageBuffer: req.file?.buffer || null,
      mimeType: req.file?.mimetype || "image/jpeg",
    });

    res.json({
      extracted: result.extracted,
      usedGemini: result.usedGemini,
      logs: result.logs,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to analyze item preview" });
  }
});

app.post("/api/items", upload.single("image"), async (req, res) => {
  try {
    const body = req.body || {};
    const type = String(body.type || "LOST").toUpperCase() === "FOUND" ? "FOUND" : "LOST";
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const location = String(body.location || "Main Library").trim();
    const timestamp = body.timestamp ? new Date(body.timestamp).toISOString() : new Date().toISOString();
    const hiddenNotes = String(body.hiddenNotes || "").trim();

    if (!title && !req.file) {
      return res.status(400).json({ error: "Provide an item title or upload a photo." });
    }

    const db = readDb();

    // Stage 1: Vision & Metadata Agent
    const stage1 = await runVisionMetadataAgent({
      type,
      title,
      description,
      location,
      timestamp,
      hiddenNotes,
      imageBuffer: req.file?.buffer || null,
      mimeType: req.file?.mimetype || "image/jpeg",
    });

    const imagePreview = req.file
      ? `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`
      : null;

    const newItem = {
      id: `item-${type.toLowerCase()}-${Date.now()}`,
      type,
      title: title || stage1.extracted.suggested_title,
      description: description || stage1.extracted.suggested_description,
      location,
      timestamp,
      status: "REPORTED",
      imagePreview,
      extracted: {
        category: stage1.extracted.category,
        color: stage1.extracted.color,
        brand: stage1.extracted.brand,
        distinctive_marks: stage1.extracted.distinctive_marks,
        hidden_details: stage1.extracted.hidden_details || [],
      },
      createdAt: new Date().toISOString(),
    };

    // Stage 2: Spatial-Temporal Matching Agent
    const stage2 = await runSpatialTemporalMatchingAgent(newItem, db.items);

    if (stage2.matches.length > 0) {
      newItem.status = "MATCHED";
      const matchedIds = new Set(
        stage2.matches.flatMap((m) => [m.lostItemId, m.foundItemId])
      );
      db.items = db.items.map((item) =>
        matchedIds.has(item.id) && item.status === "REPORTED"
          ? { ...item, status: "MATCHED" }
          : item
      );
      db.matches = [...stage2.matches, ...db.matches];
    }

    db.items = [newItem, ...db.items];
    const combinedLogs = [...stage2.logs, ...stage1.logs];
    appendLogs(db, combinedLogs);
    writeDb(db);

    res.status(201).json({
      item: sanitizeItemForClient(newItem),
      newMatches: stage2.matches,
      logs: combinedLogs,
      snapshot: {
        ...getClientSnapshot(db),
        ai: getAiStatus(),
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to process item report" });
  }
});

app.post("/api/matches/:id/verify", async (req, res) => {
  try {
    const db = readDb();
    const matchIndex = db.matches.findIndex((m) => m.id === req.params.id);
    if (matchIndex === -1) {
      return res.status(404).json({ error: "Match record not found" });
    }

    const match = db.matches[matchIndex];
    const foundItem = db.items.find((i) => i.id === match.foundItemId);
    const lostItem = db.items.find((i) => i.id === match.lostItemId);

    if (!foundItem || !lostItem) {
      return res.status(404).json({ error: "Linked lost/found items not found" });
    }

    const answers = Array.isArray(req.body?.answers) ? req.body.answers : null;

    // Phase A: Generate dynamic challenge questions (no answers submitted yet)
    if (!answers || answers.length === 0) {
      if (match.questions && match.questions.length > 0 && !req.body?.regenerate) {
        return res.json({
          match,
          questions: match.questions,
          snapshot: { ...getClientSnapshot(db), ai: getAiStatus() },
        });
      }

      const stage3Q = await generateChallengeQuestions(foundItem, lostItem);
      match.questions = stage3Q.questions;
      db.matches[matchIndex] = match;
      appendLogs(db, stage3Q.logs);
      writeDb(db);

      return res.json({
        match,
        questions: match.questions,
        logs: stage3Q.logs,
        snapshot: { ...getClientSnapshot(db), ai: getAiStatus() },
      });
    }

    // Ensure questions exist before evaluation
    let questions = match.questions;
    const logsToAppend = [];
    if (!questions || questions.length === 0) {
      const stage3Q = await generateChallengeQuestions(foundItem, lostItem);
      questions = stage3Q.questions;
      match.questions = questions;
      logsToAppend.push(...stage3Q.logs);
    }

    // Phase B: Evaluate claimant answers
    const evaluation = await evaluateOwnershipClaim({
      foundItem,
      lostItem,
      questions,
      answers,
    });
    logsToAppend.push(...evaluation.logs);

    match.verification = {
      verdict: evaluation.verdict,
      confidence: evaluation.confidence,
      explanation: evaluation.explanation,
      answers,
      evaluatedAt: new Date().toISOString(),
    };

    if (evaluation.verdict === "VERIFIED") {
      match.status = "VERIFIED";
      // Stage 4: Recovery Coordinator Agent issues OTP & Pickup Desk
      const stage4 = issueRecoveryPass(foundItem);
      match.recoveryPass = stage4.recoveryPass;
      logsToAppend.push(stage4.log);

      db.items = db.items.map((item) =>
        item.id === foundItem.id || item.id === lostItem.id
          ? { ...item, status: "VERIFIED" }
          : item
      );
    } else {
      match.status = evaluation.verdict;
    }

    db.matches[matchIndex] = match;
    appendLogs(db, logsToAppend);
    writeDb(db);

    res.json({
      match,
      verification: match.verification,
      recoveryPass: match.recoveryPass,
      logs: logsToAppend,
      snapshot: { ...getClientSnapshot(db), ai: getAiStatus() },
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Ownership verification failed" });
  }
});

app.post("/api/items/:id/recover", (req, res) => {
  try {
    const db = readDb();
    const targetId = req.params.id;
    const suppliedOtp = req.body?.otp ? String(req.body.otp).trim() : null;

    const item = db.items.find((i) => i.id === targetId);
    if (!item) {
      return res.status(404).json({ error: "Item not found" });
    }

    const matchIndex = db.matches.findIndex(
      (m) =>
        (m.lostItemId === targetId || m.foundItemId === targetId) &&
        (m.status === "VERIFIED" || m.status === "RECOVERED")
    );

    let updatedMatch = null;
    const idsToRecover = new Set([targetId]);

    if (matchIndex !== -1) {
      const match = db.matches[matchIndex];
      if (suppliedOtp && match.recoveryPass?.otp && suppliedOtp !== match.recoveryPass.otp) {
        return res.status(400).json({
          error: `OTP mismatch. Expected 6-digit pickup code issued for ${match.recoveryPass.pickupDesk}.`,
        });
      }
      const now = new Date().toISOString();
      match.status = "RECOVERED";
      if (match.recoveryPass) {
        match.recoveryPass.recoveredAt = now;
      }
      db.matches[matchIndex] = match;
      updatedMatch = match;
      idsToRecover.add(match.lostItemId);
      idsToRecover.add(match.foundItemId);
    }

    db.items = db.items.map((i) =>
      idsToRecover.has(i.id) ? { ...i, status: "RECOVERED" } : i
    );

    const desk = updatedMatch?.recoveryPass?.pickupDesk || "Campus Lost & Found Desk";
    const otpText = updatedMatch?.recoveryPass?.otp ? ` (OTP #${updatedMatch.recoveryPass.otp})` : "";
    const recoveryLog = createLog(
      4,
      "Recovery Coordinator Agent",
      "success",
      `Confirmed physical handoff for "${item.title}" at ${desk}${otpText}. Status updated to RECOVERED.`
    );

    appendLogs(db, [recoveryLog]);
    writeDb(db);

    res.json({
      item: sanitizeItemForClient(db.items.find((i) => i.id === targetId)),
      match: updatedMatch,
      snapshot: { ...getClientSnapshot(db), ai: getAiStatus() },
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to confirm recovery" });
  }
});

app.post("/api/reset", (_req, res) => {
  const db = resetDb();
  res.json({
    message: "Demo store reset to pre-seeded campus items.",
    snapshot: { ...getClientSnapshot(db), ai: getAiStatus() },
  });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    const ai = getAiStatus();
    console.log(
      `[Back2You Server] Running on http://localhost:${PORT} | Gemini 2.5 Flash: ${
        ai.configured ? "LIVE" : "FALLBACK MODE (set GEMINI_API_KEY in .env for live AI)"
      }`
    );
  });
}

export default app;
