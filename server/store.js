import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const IS_VERCEL = Boolean(process.env.VERCEL);
const DATA_DIR = IS_VERCEL ? os.tmpdir() : path.join(__dirname, "data");
const DB_PATH = path.join(DATA_DIR, IS_VERCEL ? "back2you-db.json" : "db.json");

let memoryCache = null;

export const CAMPUS_ZONES = [
  "Main Library",
  "Student Union",
  "Engineering Hall",
  "Science Quad",
  "Campus Recreation Center",
  "Dining Commons",
  "Auditorium / Event Hall",
];

export const PICKUP_DESKS = {
  "Main Library": "Main Library Security Desk (1st Floor Lobby)",
  "Student Union": "Student Union Welcome Desk (Atrium)",
  "Engineering Hall": "Engineering Hall Front Desk (Room 102)",
  "Science Quad": "Science Center Safety Kiosk",
  "Campus Recreation Center": "Rec Center Equipment & Safety Desk",
  "Dining Commons": "Student Union Welcome Desk (Atrium)",
  "Auditorium / Event Hall": "Event Hall Lost & Found Booth",
};

export const ADJACENT_ZONES = {
  "Main Library": ["Science Quad", "Student Union"],
  "Student Union": ["Main Library", "Dining Commons", "Auditorium / Event Hall"],
  "Engineering Hall": ["Science Quad"],
  "Science Quad": ["Main Library", "Engineering Hall"],
  "Campus Recreation Center": ["Dining Commons"],
  "Dining Commons": ["Student Union", "Campus Recreation Center"],
  "Auditorium / Event Hall": ["Student Union"],
};

export function getPickupDesk(zone) {
  return PICKUP_DESKS[zone] || "Main Library Security Desk (1st Floor Lobby)";
}

function isoMinutesAgo(minutesAgo) {
  return new Date(Date.now() - minutesAgo * 60 * 1000).toISOString();
}

export function createSeedData() {
  const now = Date.now();
  const t = (minsAgo) => new Date(now - minsAgo * 60 * 1000).toISOString();

  const items = [
    // 1. Pre-matched Scenario A: AirPods Pro (Main Library) -> Ready for Verify Ownership!
    {
      id: "item-found-airpods",
      type: "FOUND",
      title: "White Wireless Earbuds in Charging Case",
      description: "Found on a 2nd floor quiet study desk near the west windows. Has a clear protective sleeve.",
      location: "Main Library",
      timestamp: t(55),
      status: "MATCHED",
      imagePreview: null,
      extracted: {
        category: "Audio / Electronics",
        color: "White",
        brand: "Apple AirPods Pro (2nd Gen)",
        distinctive_marks: "Clear silicone case with slight scuff on back hinge",
        hidden_details: [
          "Small blue cat paw sticker inside the back of the clear case",
          "Laser-engraved initials 'M.K.' inside the charging lid",
          "Paired Bluetooth device name starts with 'Maya'",
        ],
      },
      createdAt: t(55),
    },
    {
      id: "item-lost-airpods",
      type: "LOST",
      title: "Apple AirPods Pro 2nd Gen",
      description: "Left them on a 2nd floor study table at Main Library after my afternoon study session. Clear protective case on them.",
      location: "Main Library",
      timestamp: t(140),
      status: "MATCHED",
      imagePreview: null,
      extracted: {
        category: "Audio / Electronics",
        color: "White",
        brand: "Apple AirPods Pro",
        distinctive_marks: "Clear protective case",
        hidden_details: [],
      },
      createdAt: t(120),
    },

    // 2. Pre-matched Scenario B: Laptop Charger (Engineering Hall) -> Second match candidate
    {
      id: "item-found-charger",
      type: "FOUND",
      title: "96W USB-C Laptop Power Adapter + Cable",
      description: "Turned in from Engineering Hall Room 204 after lab section. White brick with braided USB-C cable.",
      location: "Engineering Hall",
      timestamp: t(170),
      status: "MATCHED",
      imagePreview: null,
      extracted: {
        category: "Laptops & Chargers",
        color: "White",
        brand: "Apple MacBook Pro 96W",
        distinctive_marks: "Long braided white USB-C cord",
        hidden_details: [
          "Neon green velcro cable strap wrapped around the cord",
          "Handwritten 'ECE 301' label on the side of the power brick",
        ],
      },
      createdAt: t(170),
    },
    {
      id: "item-lost-charger",
      type: "LOST",
      title: "MacBook Pro USB-C Charger",
      description: "Forgot my MacBook power brick and braided cable plugged under the desk in Engineering Hall.",
      location: "Engineering Hall",
      timestamp: t(240),
      status: "MATCHED",
      imagePreview: null,
      extracted: {
        category: "Laptops & Chargers",
        color: "White",
        brand: "Apple",
        distinctive_marks: "Braided USB-C cable",
        hidden_details: [],
      },
      createdAt: t(210),
    },

    // 3. Pre-verified Scenario C: Hydro Flask (Campus Rec Center) -> Shows active Recovery Pass & OTP
    {
      id: "item-found-hydro",
      type: "FOUND",
      title: "32oz Cobalt Blue Insulated Water Bottle",
      description: "Left near the weight room water fountain at Campus Recreation Center. Wide mouth cap.",
      location: "Campus Recreation Center",
      timestamp: t(300),
      status: "VERIFIED",
      imagePreview: null,
      extracted: {
        category: "Drinkware / Hydro Flask",
        color: "Cobalt Blue",
        brand: "Hydro Flask",
        distinctive_marks: "Wide mouth flex cap",
        hidden_details: [
          "Joshua Tree National Park sticker near the bottom",
          "Small dent on the lower rim",
          "Black paracord strap with carabiner",
        ],
      },
      createdAt: t(300),
    },
    {
      id: "item-lost-hydro",
      type: "LOST",
      title: "Blue 32oz Hydro Flask Bottle",
      description: "Missing my cobalt blue Hydro Flask after my workout at the Rec Center.",
      location: "Campus Recreation Center",
      timestamp: t(360),
      status: "VERIFIED",
      imagePreview: null,
      extracted: {
        category: "Drinkware / Hydro Flask",
        color: "Blue",
        brand: "Hydro Flask",
        distinctive_marks: "32oz wide mouth bottle",
        hidden_details: [],
      },
      createdAt: t(330),
    },

    // 4. Unmatched FOUND Wallet (Student Union) -> Matches "Load Sample Lost" immediately!
    {
      id: "item-found-wallet",
      type: "FOUND",
      title: "Slim Brown Leather Bifold Wallet",
      description: "Picked up near the coffee counter booths in the Student Union atrium. Scuffed corners.",
      location: "Student Union",
      timestamp: t(40),
      status: "REPORTED",
      imagePreview: null,
      extracted: {
        category: "Wallet / Personal",
        color: "Cognac Brown",
        brand: "Fossil",
        distinctive_marks: "Worn corner stitching on leather fold",
        hidden_details: [
          "Yellow Metro transit card and a stamped campus coffee punch card inside",
          "Tiny polaroid photo of a golden retriever tucked in the ID window",
          "Debit card inside ending in 7741",
        ],
      },
      createdAt: t(40),
    },

    // 5. Unmatched LOST ID Card (Dining Commons) -> Matches "Load Sample Found" immediately!
    {
      id: "item-lost-id",
      type: "LOST",
      title: "University Student ID Card",
      description: "Dropped my campus student ID card somewhere between the Dining Commons checkout and outdoor tables.",
      location: "Dining Commons",
      timestamp: t(130),
      status: "REPORTED",
      imagePreview: null,
      extracted: {
        category: "ID Card / Access",
        color: "Blue & White",
        brand: "State University Campus ID",
        distinctive_marks: "Slot-punched top edge for lanyard",
        hidden_details: [],
      },
      createdAt: t(115),
    },

    // 6. Unmatched FOUND Textbook (Science Quad)
    {
      id: "item-found-textbook",
      type: "FOUND",
      title: "Linear Algebra & Its Applications (6th Ed.) Textbook",
      description: "Left on a stone bench in the Science Quad outside the chemistry building.",
      location: "Science Quad",
      timestamp: t(260),
      status: "REPORTED",
      imagePreview: null,
      extracted: {
        category: "Textbooks / Academic",
        color: "Blue & Orange Cover",
        brand: "Pearson (Lay, Lay, McDonald)",
        distinctive_marks: "Slightly creased bottom spine",
        hidden_details: [
          "Yellow sticky note tabs marking Chapter 4 Eigenvalues",
          "Name 'Priya S.' written in pencil on the inside front cover",
        ],
      },
      createdAt: t(260),
    },
  ];

  const matches = [
    {
      id: "match-airpods-01",
      lostItemId: "item-lost-airpods",
      foundItemId: "item-found-airpods",
      score: 94,
      reason:
        "High semantic & spatial-temporal match: Apple AirPods Pro in a clear case reported lost and found in Main Library 85 minutes apart (Found after Lost).",
      status: "PENDING_VERIFICATION",
      questions: [],
      verification: null,
      recoveryPass: null,
      createdAt: t(54),
    },
    {
      id: "match-charger-01",
      lostItemId: "item-lost-charger",
      foundItemId: "item-found-charger",
      score: 89,
      reason:
        "Strong zone and hardware match: MacBook Pro USB-C power adapter with braided cable reported in Engineering Hall within a 70-minute plausible window.",
      status: "PENDING_VERIFICATION",
      questions: [],
      verification: null,
      recoveryPass: null,
      createdAt: t(168),
    },
    {
      id: "match-hydro-01",
      lostItemId: "item-lost-hydro",
      foundItemId: "item-found-hydro",
      score: 95,
      reason:
        "Exact brand, color, capacity, and Campus Recreation Center zone overlap within a 60-minute recovery window.",
      status: "VERIFIED",
      questions: [
        "Is there a sticker anywhere on the bottle, and what does it depict?",
        "Are there any specific physical marks, dents, or attachments on the cap/handle?",
      ],
      verification: {
        verdict: "VERIFIED",
        confidence: 97,
        explanation:
          "Claimant accurately identified the Joshua Tree National Park sticker, lower rim dent, and black paracord carabiner.",
        answers: [
          "It has a Joshua Tree National Park sticker near the bottom",
          "Small dent on the bottom rim and a black paracord handle with a carabiner",
        ],
        evaluatedAt: t(285),
      },
      recoveryPass: {
        otp: "482915",
        pickupDesk: getPickupDesk("Campus Recreation Center"),
        issuedAt: t(285),
        recoveredAt: null,
        instructions:
          "Present this 6-digit OTP and your campus ID at the desk to claim your item.",
      },
      createdAt: t(298),
    },
  ];

  const telemetryLogs = [
    {
      id: "log-seed-1",
      stage: "Vision & Metadata Agent",
      agentNumber: 1,
      status: "success",
      message:
        "Indexed 9 campus items across 7 zones (ID cards, chargers, AirPods, wallets, textbooks, Hydro Flasks) with private hidden_details isolated.",
      timestamp: isoMinutesAgo(60),
    },
    {
      id: "log-seed-2",
      stage: "Spatial-Temporal Matching Agent",
      agentNumber: 2,
      status: "success",
      message:
        "Flagged 3 high-confidence matches (>=75%): AirPods Pro (94%), MacBook Charger (89%), Hydro Flask (95%).",
      timestamp: isoMinutesAgo(54),
    },
    {
      id: "log-seed-3",
      stage: "Recovery Coordinator Agent",
      agentNumber: 4,
      status: "success",
      message:
        "Issued Recovery Pass OTP #482915 for verified Hydro Flask at Rec Center Equipment & Safety Desk.",
      timestamp: isoMinutesAgo(45),
    },
  ];

  return { items, matches, telemetryLogs };
}

function ensureStoreInitialized() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedData();
    memoryCache = seed;
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), "utf-8");
  }
}

export function readDb() {
  try {
    ensureStoreInitialized();
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    memoryCache = parsed;
    return parsed;
  } catch {
    if (memoryCache) return memoryCache;
    const seed = createSeedData();
    writeDb(seed);
    return seed;
  }
}

export function writeDb(data) {
  memoryCache = data;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch {
    // Fallback to in-memory cache if filesystem write fails
  }
}

export function resetDb() {
  const seed = createSeedData();
  writeDb(seed);
  return seed;
}

/**
 * Strips private `hidden_details` from items returned to the browser so
 * anti-fraud challenge answers are never leaked in client network responses.
 */
export function sanitizeItemForClient(item) {
  const hiddenCount = Array.isArray(item.extracted?.hidden_details)
    ? item.extracted.hidden_details.length
    : 0;
  return {
    ...item,
    extracted: {
      category: item.extracted?.category || "Other",
      color: item.extracted?.color || "Unknown",
      brand: item.extracted?.brand || "Unknown",
      distinctive_marks: item.extracted?.distinctive_marks || "None noted",
      hiddenDetailsCount: hiddenCount,
    },
  };
}

export function getClientSnapshot(db) {
  return {
    items: db.items.map(sanitizeItemForClient),
    matches: db.matches,
    telemetryLogs: db.telemetryLogs,
    zones: CAMPUS_ZONES,
    pickupDesks: PICKUP_DESKS,
  };
}
