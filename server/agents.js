import { GoogleGenAI, Type } from "@google/genai";
import { ADJACENT_ZONES, getPickupDesk } from "./store.js";

const MODEL_NAME = "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 10000;

function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey || apiKey === "your_gemini_api_key_here") {
    return null;
  }
  return new GoogleGenAI({ apiKey });
}

async function withTimeout(promise, ms = GEMINI_TIMEOUT_MS) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Gemini timeout after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function createLog(agentNumber, stage, status, message, meta = {}) {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    agentNumber,
    stage,
    status,
    message,
    meta,
    timestamp: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Stage 1: Vision & Metadata Agent
// ---------------------------------------------------------------------------

function mockExtractMetadata({ type, title, description, imageBuffer, hiddenNotes }) {
  const text = `${title || ""} ${description || ""}`.toLowerCase();

  let category = "Other";
  if (/airpod|earbud|headphone|speaker|audio|beats|sony/.test(text)) {
    category = "Audio / Electronics";
  } else if (/laptop|macbook|charger|adapter|cable|usb-c|ipad|tablet/.test(text)) {
    category = "Laptops & Chargers";
  } else if (/wallet|cardholder|purse|cash|bifold/.test(text)) {
    category = "Wallet / Personal";
  } else if (/id card|student id|campus id|badge|keycard|lanyard/.test(text)) {
    category = "ID Card / Access";
  } else if (/hydro|flask|bottle|tumbler|stanley|yeti|thermos/.test(text)) {
    category = "Drinkware / Hydro Flask";
  } else if (/textbook|book|notebook|calculus|algebra|biology|pearson/.test(text)) {
    category = "Textbooks / Academic";
  } else if (/key|keys|fob|keychain/.test(text)) {
    category = "Keys & Accessories";
  }

  const colorList = [
    ["cobalt blue", "Cobalt Blue"],
    ["navy", "Navy Blue"],
    ["blue", "Blue"],
    ["cognac brown", "Cognac Brown"],
    ["brown", "Brown"],
    ["black", "Black"],
    ["matte black", "Matte Black"],
    ["white", "White"],
    ["silver", "Silver"],
    ["space gray", "Space Gray"],
    ["red", "Red"],
    ["green", "Green"],
    ["pink", "Pink"],
    ["yellow", "Yellow"],
  ];
  const matchedColor = colorList.find(([kw]) => text.includes(kw));
  const color = matchedColor ? matchedColor[1] : "Unspecified";

  const brandList = [
    ["airpods pro", "Apple AirPods Pro"],
    ["airpods", "Apple AirPods"],
    ["macbook", "Apple MacBook"],
    ["apple", "Apple"],
    ["hydro flask", "Hydro Flask"],
    ["hydroflask", "Hydro Flask"],
    ["fossil", "Fossil"],
    ["herschel", "Herschel"],
    ["pearson", "Pearson"],
    ["state university", "State University Campus ID"],
    ["samsung", "Samsung"],
    ["sony", "Sony"],
    ["dell", "Dell"],
    ["anker", "Anker"],
  ];
  const matchedBrand = brandList.find(([kw]) => text.includes(kw));
  const brand = matchedBrand ? matchedBrand[1] : "Generic / Unbranded";

  const marks = [];
  if (/sticker|decal/.test(text)) marks.push("Sticker(s) present");
  if (/scratch|scuff|dent|worn|crease/.test(text)) marks.push("Visible wear/scuff marks");
  if (/clear case|silicone case|case/.test(text)) marks.push("Protective case attached");
  if (/lanyard|strap|carabiner|keychain/.test(text)) marks.push("Lanyard or strap attachment");
  if (/braided/.test(text)) marks.push("Braided cable");
  const distinctive_marks = marks.length > 0 ? marks.join("; ") : "No major external marks noted";

  const hidden_details = [];
  if (type === "FOUND") {
    if (hiddenNotes && hiddenNotes.trim()) {
      hiddenNotes
        .split(/[;\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((s) => hidden_details.push(s));
    }
    if (hidden_details.length === 0) {
      if (category === "ID Card / Access") {
        hidden_details.push("Cardholder full name and student ID suffix printed on front");
        hidden_details.push("Department or meal-plan sticker on the back");
      } else if (category === "Wallet / Personal") {
        hidden_details.push("Specific cards, transit pass, or photos tucked inside sleeves");
      } else if (category === "Audio / Electronics") {
        hidden_details.push("Custom Bluetooth pairing name or inner lid engraving/sticker");
      } else {
        hidden_details.push(`Specific identifying mark noted on item: ${distinctive_marks}`);
      }
    }
  }

  const suggested_title =
    title?.trim() ||
    (imageBuffer
      ? `${color !== "Unspecified" ? color + " " : ""}${brand !== "Generic / Unbranded" ? brand : category}`
      : "Campus Item");

  const suggested_description =
    description?.trim() ||
    `Observed ${color.toLowerCase()} ${category.toLowerCase()} (${brand}). ${distinctive_marks}.`;

  return {
    suggested_title,
    suggested_description,
    category,
    color,
    brand,
    distinctive_marks,
    hidden_details,
  };
}

export async function runVisionMetadataAgent({
  type = "LOST",
  title = "",
  description = "",
  location = "",
  timestamp = "",
  hiddenNotes = "",
  imageBuffer = null,
  mimeType = "image/jpeg",
}) {
  const ai = getGeminiClient();
  const logs = [];

  if (!ai) {
    const fallback = mockExtractMetadata({ type, title, description, imageBuffer, hiddenNotes });
    logs.push(
      createLog(
        1,
        "Vision & Metadata Agent",
        "fallback",
        `Extracted structured metadata (${fallback.category}, ${fallback.color}, ${fallback.brand}) via deterministic fallback (no GEMINI_API_KEY configured).`
      )
    );
    return { extracted: fallback, usedGemini: false, logs };
  }

  try {
    const contents = [];
    if (imageBuffer) {
      contents.push({
        inlineData: {
          mimeType: mimeType || "image/jpeg",
          data: imageBuffer.toString("base64"),
        },
      });
    }

    contents.push({
      text: `You are the Vision & Metadata Agent for Back2You, a campus Lost & Found AI system.
Analyze the item details (and image if attached) and extract clean structured metadata.
Report Type: ${type}
Title: ${title || "(not provided - infer from image)"}
Description: ${description || "(not provided - infer from image)"}
Campus Zone: ${location || "Unspecified"}
Timestamp: ${timestamp || "Now"}
Private Finder Notes (if any): ${hiddenNotes || "None"}

Rules:
- Keep category concise (e.g., "Audio / Electronics", "Wallet / Personal", "ID Card / Access", "Laptops & Chargers", "Textbooks / Academic", "Drinkware / Hydro Flask", "Keys & Accessories", "Other").
- For FOUND items ONLY, populate hidden_details with 2-3 specific private verification details (e.g. sticker details, initials, contents inside, card names, lock-screen cues, or private finder notes) that will be kept secret to quiz claimants later. For LOST items, return an empty hidden_details array [].`,
    });

    const response = await withTimeout(
      ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggested_title: { type: Type.STRING },
              suggested_description: { type: Type.STRING },
              category: { type: Type.STRING },
              color: { type: Type.STRING },
              brand: { type: Type.STRING },
              distinctive_marks: { type: Type.STRING },
              hidden_details: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              "suggested_title",
              "suggested_description",
              "category",
              "color",
              "brand",
              "distinctive_marks",
              "hidden_details",
            ],
          },
        },
      })
    );

    const parsed = JSON.parse(response.text);
    const mergedHidden =
      type === "FOUND"
        ? Array.from(
            new Set([
              ...(Array.isArray(parsed.hidden_details) ? parsed.hidden_details : []),
              ...(hiddenNotes
                ? hiddenNotes
                    .split(/[;\n]+/)
                    .map((s) => s.trim())
                    .filter(Boolean)
                : []),
            ])
          )
        : [];

    const extracted = {
      suggested_title: parsed.suggested_title || title || "Campus Item",
      suggested_description: parsed.suggested_description || description || "",
      category: parsed.category || "Other",
      color: parsed.color || "Unspecified",
      brand: parsed.brand || "Generic",
      distinctive_marks: parsed.distinctive_marks || "None noted",
      hidden_details: mergedHidden,
    };

    logs.push(
      createLog(
        1,
        "Vision & Metadata Agent",
        "success",
        `Gemini 2.5 Flash extracted ${extracted.category} (${extracted.color}, ${extracted.brand})${
          type === "FOUND" ? ` with ${extracted.hidden_details.length} private verification cues.` : "."
        }`
      )
    );
    return { extracted, usedGemini: true, logs };
  } catch (err) {
    const fallback = mockExtractMetadata({ type, title, description, imageBuffer, hiddenNotes });
    logs.push(
      createLog(
        1,
        "Vision & Metadata Agent",
        "fallback",
        `Gemini unavailable (${err.message}); used deterministic metadata extraction (${fallback.category}, ${fallback.color}).`
      )
    );
    return { extracted: fallback, usedGemini: false, logs };
  }
}

// ---------------------------------------------------------------------------
// Stage 2: Spatial-Temporal Matching Agent
// ---------------------------------------------------------------------------

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !["the", "and", "with", "near", "from", "for", "item", "campus"].includes(w));
}

function computeZoneScore(zoneA, zoneB) {
  if (!zoneA || !zoneB) return { points: 10, label: "unknown zone" };
  if (zoneA === zoneB) return { points: 25, label: `exact zone match (${zoneA})` };
  const neighbors = ADJACENT_ZONES[zoneA] || [];
  if (neighbors.includes(zoneB)) return { points: 16, label: `adjacent zones (${zoneA} <-> ${zoneB})` };
  return { points: 5, label: `different zones (${zoneA} vs ${zoneB})` };
}

function computeTemporalPlausibility(lostTs, foundTs) {
  const lostMs = new Date(lostTs).getTime();
  const foundMs = new Date(foundTs).getTime();
  if (Number.isNaN(lostMs) || Number.isNaN(foundMs)) {
    return { points: 10, plausible: true, label: "timestamp unverified" };
  }
  const diffHours = (foundMs - lostMs) / (1000 * 60 * 60);
  if (diffHours >= -0.25 && diffHours <= 72) {
    return {
      points: 20,
      plausible: true,
      label: `plausible window (found ${Math.max(0, Math.round(diffHours * 60))}m after lost)`,
    };
  }
  if (diffHours > 72 && diffHours <= 168) {
    return { points: 12, plausible: true, label: `extended window (${Math.round(diffHours)}h apart)` };
  }
  return {
    points: 0,
    plausible: false,
    label: `implausible timeline (found ${Math.abs(Math.round(diffHours * 60))}m ${diffHours < 0 ? "before" : "far after"} lost)`,
  };
}

function computeDeterministicMatch(lostItem, foundItem) {
  const lostExt = lostItem.extracted || {};
  const foundExt = foundItem.extracted || {};

  let semanticPoints = 0;
  const catA = (lostExt.category || "").toLowerCase();
  const catB = (foundExt.category || "").toLowerCase();
  if (catA && catB && (catA === catB || catA.split("/")[0].trim() === catB.split("/")[0].trim())) {
    semanticPoints += 26;
  }

  const lostTokens = new Set(
    tokenize(`${lostItem.title} ${lostItem.description} ${lostExt.brand} ${lostExt.color} ${lostExt.distinctive_marks}`)
  );
  const foundTokens = new Set(
    tokenize(`${foundItem.title} ${foundItem.description} ${foundExt.brand} ${foundExt.color} ${foundExt.distinctive_marks}`)
  );

  let overlap = 0;
  for (const tok of lostTokens) {
    if (foundTokens.has(tok)) overlap += 1;
  }
  const unionSize = Math.max(1, new Set([...lostTokens, ...foundTokens]).size);
  const jaccard = overlap / unionSize;
  semanticPoints += Math.min(29, Math.round(jaccard * 75) + (overlap >= 2 ? 8 : 0));

  const zone = computeZoneScore(lostItem.location, foundItem.location);
  const temporal = computeTemporalPlausibility(lostItem.timestamp, foundItem.timestamp);

  const rawScore = Math.min(99, Math.max(5, semanticPoints + zone.points + temporal.points));
  const reason = `Score ${rawScore}/100: ${
    catA === catB ? `Same category (${foundExt.category})` : "Cross-category comparison"
  }, ${zone.label}, and ${temporal.label}.`;

  return { score: rawScore, reason, zone, temporal };
}

export async function runSpatialTemporalMatchingAgent(newItem, existingItems) {
  const oppositeType = newItem.type === "LOST" ? "FOUND" : "LOST";
  const candidates = existingItems.filter(
    (item) => item.type === oppositeType && item.status !== "RECOVERED" && item.id !== newItem.id
  );

  const logs = [];
  if (candidates.length === 0) {
    logs.push(
      createLog(2, "Spatial-Temporal Matching Agent", "info", "No active opposite-status items to compare against.")
    );
    return { matches: [], logs };
  }

  // Score deterministically first to rank candidates
  const baselinePairs = candidates.map((candidate) => {
    const lostItem = newItem.type === "LOST" ? newItem : candidate;
    const foundItem = newItem.type === "FOUND" ? newItem : candidate;
    const baseline = computeDeterministicMatch(lostItem, foundItem);
    return { candidate, lostItem, foundItem, baseline };
  });

  baselinePairs.sort((a, b) => b.baseline.score - a.baseline.score);
  const topPairs = baselinePairs.slice(0, 4);

  const ai = getGeminiClient();
  let evaluatedResults = null;

  if (ai) {
    try {
      const payload = topPairs.map(({ candidate, lostItem, foundItem, baseline }) => ({
        candidateId: candidate.id,
        lost: {
          title: lostItem.title,
          description: lostItem.description,
          location: lostItem.location,
          timestamp: lostItem.timestamp,
          extracted: lostItem.extracted,
        },
        found: {
          title: foundItem.title,
          description: foundItem.description,
          location: foundItem.location,
          timestamp: foundItem.timestamp,
          extracted: {
            category: foundItem.extracted?.category,
            color: foundItem.extracted?.color,
            brand: foundItem.extracted?.brand,
            distinctive_marks: foundItem.extracted?.distinctive_marks,
          },
        },
        spatialHint: baseline.zone.label,
        temporalHint: baseline.temporal.label,
      }));

      const response = await withTimeout(
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: [
            {
              text: `You are the Spatial-Temporal Matching Agent for Back2You campus Lost & Found.
Evaluate each Lost/Found pair and assign a match score (0 to 100) plus a concise 1-sentence reason.
Scoring rules:
- Combine semantic/visual similarity (category, brand, color, distinctive marks) with campus zone overlap and timestamp plausibility (Found timestamp >= Lost timestamp within 72 hours is plausible; Found significantly before Lost is implausible).
- Only score >= 75 if the items genuinely appear to be the same object.

Pairs to evaluate:
${JSON.stringify(payload, null, 2)}`,
            },
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                evaluations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      candidateId: { type: Type.STRING },
                      score: { type: Type.NUMBER },
                      reason: { type: Type.STRING },
                    },
                    required: ["candidateId", "score", "reason"],
                  },
                },
              },
              required: ["evaluations"],
            },
          },
        })
      );

      const parsed = JSON.parse(response.text);
      if (Array.isArray(parsed.evaluations)) {
        evaluatedResults = new Map(
          parsed.evaluations.map((e) => [
            e.candidateId,
            { score: Math.max(0, Math.min(100, Math.round(e.score))), reason: e.reason },
          ])
        );
      }
    } catch (err) {
      logs.push(
        createLog(
          2,
          "Spatial-Temporal Matching Agent",
          "fallback",
          `Gemini scoring fallback triggered (${err.message}); using spatial-temporal heuristic scoring.`
        )
      );
    }
  }

  const actionableMatches = [];
  let highestScore = 0;

  for (const pair of topPairs) {
    const aiEval = evaluatedResults?.get(pair.candidate.id);
    const finalScore = aiEval ? aiEval.score : pair.baseline.score;
    const finalReason = aiEval ? aiEval.reason : pair.baseline.reason;
    if (finalScore > highestScore) highestScore = finalScore;

    if (finalScore >= 75) {
      actionableMatches.push({
        id: `match-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        lostItemId: pair.lostItem.id,
        foundItemId: pair.foundItem.id,
        score: finalScore,
        reason: finalReason,
        status: "PENDING_VERIFICATION",
        questions: [],
        verification: null,
        recoveryPass: null,
        createdAt: new Date().toISOString(),
      });
    }
  }

  if (actionableMatches.length > 0) {
    logs.push(
      createLog(
        2,
        "Spatial-Temporal Matching Agent",
        "success",
        `Evaluated ${candidates.length} active opposite-status item(s) — flagged ${actionableMatches.length} actionable match(es) >= 75% (top score: ${highestScore}%).`
      )
    );
  } else {
    logs.push(
      createLog(
        2,
        "Spatial-Temporal Matching Agent",
        "info",
        `Compared against ${candidates.length} active opposite-status item(s); top score ${highestScore}% (below 75% threshold).`
      )
    );
  }

  return { matches: actionableMatches, logs };
}

// ---------------------------------------------------------------------------
// Stage 3: Ownership Gatekeeper (Verification Agent)
// ---------------------------------------------------------------------------

function mockGenerateQuestions(foundItem) {
  const details = foundItem.extracted?.hidden_details || [];
  if (details.length === 0) {
    return [
      `Describe a specific mark, sticker, or personal detail on this ${foundItem.extracted?.category || "item"} not listed in the public post.`,
      "What contents, accessories, or identifiers were with it when lost?",
    ];
  }

  return details.slice(0, 3).map((detail) => {
    const lower = detail.toLowerCase();
    if (/sticker|decal/.test(lower)) {
      return "Is there a sticker or decal on/inside the item? Describe its design and exact placement.";
    }
    if (/engrav|initial|name|written|label/.test(lower)) {
      return "Are there any initials, handwritten labels, or names marked on the item? What does it say?";
    }
    if (/bluetooth|lock|wallpaper|screen/.test(lower)) {
      return "What custom device name, lock-screen image, or digital identifier is associated with it?";
    }
    if (/card|debit|metro|transit|photo|polaroid|pass/.test(lower)) {
      return "Name one specific card, pass, photo, or item kept inside (including any last-4 digits if applicable).";
    }
    if (/dent|scratch|scuff|crack|sticky|note|chapter/.test(lower)) {
      return "Describe a subtle wear mark, dent, bookmark, or note inside/on the item.";
    }
    if (/cable|strap|velcro|paracord|carabiner/.test(lower)) {
      return "What color or type of strap, cable tie, or attachment is connected to it?";
    }
    return `Provide a specific private detail about the ${foundItem.extracted?.brand || "item"} that only the true owner would know.`;
  });
}

function mockEvaluateAnswers(foundItem, answers) {
  const hiddenDetails = foundItem.extracted?.hidden_details || [];
  const joinedAnswers = (answers || []).join(" ").toLowerCase();

  if (!joinedAnswers.trim()) {
    return {
      verdict: "REJECTED",
      confidence: 10,
      explanation: "No verification details were provided to confirm ownership.",
    };
  }

  const secretText = `${hiddenDetails.join(" ")} ${foundItem.description || ""}`.toLowerCase();
  const secretKeywords = Array.from(
    new Set(
      secretText
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter(
          (w) =>
            w.length >= 3 &&
            ![
              "the",
              "and",
              "with",
              "inside",
              "near",
              "back",
              "front",
              "small",
              "tiny",
              "item",
              "card",
              "sticker",
              "written",
              "found",
            ].includes(w)
        )
    )
  );

  // Also check 2-4 char initials or digits
  const numbersOrInitials = secretText.match(/\b\d{3,4}\b|\b[a-z]\.[a-z]\.?\b/g) || [];
  const allTargets = Array.from(new Set([...secretKeywords, ...numbersOrInitials]));

  let hits = 0;
  const matchedTerms = [];
  for (const kw of allTargets) {
    const cleanKw = kw.replace(/\./g, "");
    if (joinedAnswers.includes(kw) || (cleanKw.length >= 2 && joinedAnswers.replace(/\./g, "").includes(cleanKw))) {
      hits += 1;
      matchedTerms.push(kw);
    }
  }

  const ratio = allTargets.length > 0 ? hits / Math.min(6, allTargets.length) : 0;

  if (hits >= 2 || ratio >= 0.45) {
    return {
      verdict: "VERIFIED",
      confidence: Math.min(98, 76 + hits * 6),
      explanation: `Claimant matched key private attributes (${matchedTerms.slice(0, 4).join(", ")}). Ownership verified.`,
    };
  }
  if (hits === 1) {
    return {
      verdict: "NEEDS_REVIEW",
      confidence: 55,
      explanation: `Partial match (${matchedTerms[0]}), but additional hidden details could not be confirmed. Needs desk staff review.`,
    };
  }
  return {
    verdict: "REJECTED",
    confidence: 18,
    explanation: "Answers did not match the private attributes recorded on the found item.",
  };
}

export async function generateChallengeQuestions(foundItem, lostItem) {
  const ai = getGeminiClient();
  const logs = [];

  if (!ai) {
    const questions = mockGenerateQuestions(foundItem);
    logs.push(
      createLog(
        3,
        "Ownership Gatekeeper",
        "fallback",
        `Generated ${questions.length} anti-fraud challenge questions from private hidden_details (deterministic mode).`
      )
    );
    return { questions, logs };
  }

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: [
          {
            text: `You are the Ownership Gatekeeper Agent for Back2You.
Generate 2 to 3 short, crisp verification questions to test whether the claimant truly owns the Found item.
CRITICAL SECURITY RULE: NEVER reveal or hint at the answers in your questions!

Found Item Public Title: ${foundItem.title}
Found Item Public Description: ${foundItem.description}
Found Item Private hidden_details (DO NOT LEAK): ${JSON.stringify(foundItem.extracted?.hidden_details || [])}
Lost Report Claim: ${lostItem.title} — ${lostItem.description}`,
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ["questions"],
          },
        },
      })
    );

    const parsed = JSON.parse(response.text);
    const questions =
      Array.isArray(parsed.questions) && parsed.questions.length > 0
        ? parsed.questions.slice(0, 3)
        : mockGenerateQuestions(foundItem);

    logs.push(
      createLog(
        3,
        "Ownership Gatekeeper",
        "success",
        `Gemini 2.5 Flash synthesized ${questions.length} zero-leak challenge questions from private attributes.`
      )
    );
    return { questions, logs };
  } catch (err) {
    const questions = mockGenerateQuestions(foundItem);
    logs.push(
      createLog(
        3,
        "Ownership Gatekeeper",
        "fallback",
        `Generated ${questions.length} challenge questions via fallback (${err.message}).`
      )
    );
    return { questions, logs };
  }
}

export async function evaluateOwnershipClaim({ foundItem, lostItem, questions, answers }) {
  const ai = getGeminiClient();
  const logs = [];

  if (!ai) {
    const result = mockEvaluateAnswers(foundItem, answers);
    logs.push(
      createLog(
        3,
        "Ownership Gatekeeper",
        result.verdict === "VERIFIED" ? "success" : "warning",
        `Ownership evaluation verdict: ${result.verdict} (${result.confidence}% confidence) [deterministic].`
      )
    );
    return { ...result, logs };
  }

  try {
    const qaPairs = questions.map((q, idx) => ({
      question: q,
      claimantAnswer: answers[idx] || "",
    }));

    const response = await withTimeout(
      ai.models.generateContent({
        model: MODEL_NAME,
        contents: [
          {
            text: `You are the Ownership Gatekeeper Agent evaluating a lost-and-found claim.
Compare the claimant's answers strictly against the Found item's private hidden_details.

Found Item: ${foundItem.title} (${foundItem.description})
Private hidden_details (ground truth): ${JSON.stringify(foundItem.extracted?.hidden_details || [])}
Lost Report: ${lostItem.title} (${lostItem.description})
Claimant Q&A:
${JSON.stringify(qaPairs, null, 2)}

Return verdict:
- "VERIFIED" if the claimant accurately matches key private details (minor phrasing differences are fine).
- "NEEDS_REVIEW" if partially accurate or ambiguous.
- "REJECTED" if wrong, generic, or contradictory.`,
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              verdict: { type: Type.STRING, enum: ["VERIFIED", "NEEDS_REVIEW", "REJECTED"] },
              confidence: { type: Type.NUMBER },
              explanation: { type: Type.STRING },
            },
            required: ["verdict", "confidence", "explanation"],
          },
        },
      })
    );

    const parsed = JSON.parse(response.text);
    const verdict = ["VERIFIED", "NEEDS_REVIEW", "REJECTED"].includes(parsed.verdict)
      ? parsed.verdict
      : "NEEDS_REVIEW";
    const confidence = Math.max(0, Math.min(100, Math.round(parsed.confidence ?? 50)));
    const explanation = parsed.explanation || "Verification completed.";

    logs.push(
      createLog(
        3,
        "Ownership Gatekeeper",
        verdict === "VERIFIED" ? "success" : "warning",
        `Gemini 2.5 Flash verdict: ${verdict} (${confidence}% confidence) — ${explanation}`
      )
    );
    return { verdict, confidence, explanation, logs };
  } catch (err) {
    const result = mockEvaluateAnswers(foundItem, answers);
    logs.push(
      createLog(
        3,
        "Ownership Gatekeeper",
        result.verdict === "VERIFIED" ? "success" : "warning",
        `Fallback verdict: ${result.verdict} (${result.confidence}%) due to ${err.message}.`
      )
    );
    return { ...result, logs };
  }
}

// ---------------------------------------------------------------------------
// Stage 4: Recovery Coordinator Agent
// ---------------------------------------------------------------------------

export function issueRecoveryPass(foundItem) {
  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const pickupDesk = getPickupDesk(foundItem.location);
  const recoveryPass = {
    otp,
    pickupDesk,
    issuedAt: new Date().toISOString(),
    recoveredAt: null,
    instructions: `Bring your campus ID and 6-digit OTP (${otp}) to ${pickupDesk} within 48 hours.`,
  };

  const log = createLog(
    4,
    "Recovery Coordinator Agent",
    "success",
    `Issued 6-digit OTP #${otp} and assigned pickup at ${pickupDesk}.`
  );

  return { recoveryPass, log };
}
