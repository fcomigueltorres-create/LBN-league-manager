/**
 * One-off conversion: LBN_Comprehensive_Database.xlsx -> normalized JSON seed files.
 * Run with: npx tsx scripts/parse-xlsx.mts
 * Output is committed under prisma/seed-data/ and consumed by prisma/seed.ts.
 * The `xlsx` package is only ever used here (build-time, trusted local file) and
 * is not a runtime dependency of the deployed app.
 */
import XLSX from "xlsx";
import { writeFileSync } from "node:fs";
import path from "node:path";

const SOURCE = path.join(
  process.cwd(),
  "prisma/seed-source/LBN_Comprehensive_Database.xlsx",
);
const OUT_DIR = path.join(process.cwd(), "prisma/seed-data");

const wb = XLSX.readFile(SOURCE);

function sheetRows(name: string): unknown[][] {
  const ws = wb.Sheets[name];
  if (!ws) throw new Error(`Missing sheet ${name}`);
  const rows = XLSX.utils.sheet_to_json(ws, {
    header: 1,
    defval: null,
  }) as unknown[][];
  return rows.filter((r) => r.some((c) => c !== null && c !== ""));
}

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

function num(v: unknown): number {
  if (typeof v === "number") return v;
  const n = parseFloat(str(v).replace(/[^\d.-]/g, ""));
  return Number.isNaN(n) ? 0 : n;
}

/** Parses stat strings like "3+" -> 3, "-" or "0+" -> null (no access). */
function parsePlusStat(v: unknown): number | null {
  const s = str(v);
  if (!s || s === "-") return null;
  const n = parseInt(s.replace(/\D/g, ""), 10);
  if (Number.isNaN(n) || n === 0) return null;
  return n;
}

function splitList(v: unknown): string[] {
  const s = str(v);
  if (!s || /^ninguna$/i.test(s)) return [];
  return s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}

function accessCode(v: unknown): "PRIMARY" | "SECONDARY" | "NONE" {
  const s = str(v).toUpperCase();
  if (s === "P") return "PRIMARY";
  if (s === "S") return "SECONDARY";
  return "NONE";
}

/** Parses roster quantity strings like "0-16", "0-1*", "0-1***" -> upper bound int. */
function parseMaxQty(v: unknown): number | null {
  const s = str(v).replace(/\*/g, "");
  const m = s.match(/-(\d+)/);
  if (!m) return null;
  return parseInt(m[1]!, 10);
}

// ---------------------------------------------------------------------------
// 01_Teams_Leagues -> races.json
// ---------------------------------------------------------------------------
function parseRaces() {
  const rows = sheetRows("01_Teams_Leagues").slice(1);
  const races = rows
    .filter((r) => str(r[0]))
    .map((r) => ({
      name: str(r[0]),
      leaguesText: str(r[1]),
      specialRules: splitList(r[2]),
      rerollCost: Math.round(num(r[4]) * 1000),
    }));
  writeFileSync(
    path.join(OUT_DIR, "races.json"),
    JSON.stringify(races, null, 2),
  );
  console.log(`races.json: ${races.length} rows`);
  return races;
}

// ---------------------------------------------------------------------------
// 02_Team_Positions -> positions.json
// ---------------------------------------------------------------------------
function parsePositions() {
  const rows = sheetRows("02_Team_Positions");
  const header = rows[0]!.map((h) => str(h));
  const idx = (name: string) => header.indexOf(name);
  const iTeam = idx("Team");
  const iRace = idx("Race");
  const iPos = idx("Position");
  const iType = idx("Type");
  const iMA = idx("MA");
  const iST = idx("ST");
  const iAG = idx("AG");
  const iPA = idx("PA");
  const iAV = idx("AV");
  const iSkills = idx("Skills");
  const iCost = idx("Cost");
  const iG = idx("G");
  const iA = idx("A");
  const iS = idx("S");
  const iP = idx("P");
  const iD = idx("D");
  const iM = idx("M");
  const iCant = idx("CANT.");

  const positions = rows
    .slice(1)
    .filter((r) => str(r[iTeam]) && str(r[iPos]))
    .map((r) => ({
      raceTeamName: str(r[iTeam]),
      race: str(r[iRace]),
      name: str(r[iPos]),
      type: str(r[iType]),
      ma: Math.round(num(r[iMA])),
      st: Math.round(num(r[iST])),
      ag: parsePlusStat(r[iAG]) ?? 6,
      pa: parsePlusStat(r[iPA]),
      av: parsePlusStat(r[iAV]) ?? 12,
      cost: Math.round(num(r[iCost])),
      maxQty: parseMaxQty(r[iCant]),
      innateSkills: splitList(r[iSkills]),
      accessGeneral: accessCode(r[iG]),
      accessAgility: accessCode(r[iA]),
      accessStrength: accessCode(r[iS]),
      accessPassing: accessCode(r[iP]),
      accessDevious: accessCode(r[iD]),
      accessMutation: accessCode(r[iM]),
    }));
  writeFileSync(
    path.join(OUT_DIR, "positions.json"),
    JSON.stringify(positions, null, 2),
  );
  console.log(`positions.json: ${positions.length} rows`);
  return positions;
}

// ---------------------------------------------------------------------------
// 03_Star_Players -> star_players.json
// ---------------------------------------------------------------------------
function parseStarPlayers() {
  const rows = sheetRows("03_Star_Players");
  const header = rows[0]!.map((h) => str(h));
  const idx = (name: string) => header.indexOf(name);
  const iName = idx("Name");
  const iMA = idx("MA");
  const iST = idx("ST");
  const iAG = idx("AG");
  const iPA = idx("PA");
  const iAV = idx("AV");
  const iTeam = idx("Team");
  const iSkills = idx("Skills");
  const iSpecial = idx("Special Rules");
  const iCost = idx("Cost");
  const iPlaysFor = idx("Juega para (Ligas o Reglas Especiales)");

  const seen = new Set<string>();
  const starPlayers = rows
    .slice(1)
    .filter((r) => str(r[iName]))
    .filter((r) => {
      const name = str(r[iName]);
      if (seen.has(name)) return false;
      seen.add(name);
      return true;
    })
    .map((r) => ({
      name: str(r[iName]),
      ma: Math.round(num(r[iMA])),
      st: Math.round(num(r[iST])),
      ag: parsePlusStat(r[iAG]) ?? 6,
      pa: parsePlusStat(r[iPA]),
      av: parsePlusStat(r[iAV]) ?? 12,
      teamRestriction: str(r[iTeam]),
      skills: splitList(r[iSkills]),
      specialRuleText: str(r[iSpecial]) || null,
      cost: Math.round(num(r[iCost])),
      playsFor: str(r[iPlaysFor]) || null,
    }));
  writeFileSync(
    path.join(OUT_DIR, "star_players.json"),
    JSON.stringify(starPlayers, null, 2),
  );
  console.log(`star_players.json: ${starPlayers.length} rows`);
  return starPlayers;
}

// ---------------------------------------------------------------------------
// 04_Skills -> skills.json
// ---------------------------------------------------------------------------
function parseSkills() {
  const rows = sheetRows("04_Skills").slice(1);
  const skills = rows
    .filter((r) => str(r[1]))
    .map((r) => ({
      category: str(r[0]).toUpperCase(),
      name: str(r[1]),
    }));
  writeFileSync(
    path.join(OUT_DIR, "skills.json"),
    JSON.stringify(skills, null, 2),
  );
  console.log(`skills.json: ${skills.length} rows`);
  return skills;
}

// ---------------------------------------------------------------------------
// 05_Inducements -> inducements.json
// ---------------------------------------------------------------------------
function parseInducements() {
  const rows = sheetRows("05_Inducements").slice(1);
  const inducements = rows
    .filter((r) => str(r[0]))
    .map((r) => ({
      name: str(r[0]),
      type: str(r[1]),
      qtyRange: str(r[2]),
      maxQty: parseMaxQty(r[2]) ?? 0,
      costPerUnit: Math.round(num(r[3]) * 1000),
      teamRestriction: str(r[4]),
      description: str(r[5]),
    }));
  writeFileSync(
    path.join(OUT_DIR, "inducements.json"),
    JSON.stringify(inducements, null, 2),
  );
  console.log(`inducements.json: ${inducements.length} rows`);
  return inducements;
}

// ---------------------------------------------------------------------------
// 06_Leagues -> special_rules.json (second table: "Regla Especial" | "Descripción...")
// ---------------------------------------------------------------------------
function parseSpecialRules() {
  const rows = sheetRows("06_Leagues");
  const startIdx = rows.findIndex((r) => str(r[0]) === "Regla Especial");
  const dataRows = startIdx >= 0 ? rows.slice(startIdx + 1) : [];
  const specialRules = dataRows
    .filter((r) => str(r[0]))
    .map((r) => ({
      name: str(r[0]),
      description: str(r[1]) || null,
    }));
  writeFileSync(
    path.join(OUT_DIR, "special_rules.json"),
    JSON.stringify(specialRules, null, 2),
  );
  console.log(`special_rules.json: ${specialRules.length} rows`);
  return specialRules;
}

// ---------------------------------------------------------------------------
// 07_Injury_Table -> injury_types.json
// ---------------------------------------------------------------------------
const OUTCOME_MAP: Record<string, string> = {
  "Badly Hurt": "BADLY_HURT",
  "Seriously Hurt (MNG)": "SERIOUSLY_HURT",
  "Serious Injury": "SERIOUS_INJURY",
  "Lasting Injury": "LASTING_INJURY",
  Dead: "DEAD",
};

function parseInjuryTypes() {
  const rows = sheetRows("07_Injury_Table").slice(1);
  const injuryTypes = rows
    .filter((r) => str(r[0]))
    .map((r) => {
      const rangeStr = str(r[0]);
      const [lowStr, highStr] = rangeStr.split("-");
      const name = str(r[1]);
      return {
        rollRangeLow: parseInt(lowStr ?? "0", 10),
        rollRangeHigh: parseInt(highStr ?? lowStr ?? "0", 10),
        name,
        effect: str(r[2]),
        outcome: OUTCOME_MAP[name] ?? "BADLY_HURT",
      };
    });
  writeFileSync(
    path.join(OUT_DIR, "injury_types.json"),
    JSON.stringify(injuryTypes, null, 2),
  );
  console.log(`injury_types.json: ${injuryTypes.length} rows`);
  return injuryTypes;
}

parseRaces();
parsePositions();
parseStarPlayers();
parseSkills();
parseInducements();
parseSpecialRules();
parseInjuryTypes();

console.log("Done.");
