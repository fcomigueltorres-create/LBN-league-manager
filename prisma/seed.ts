import "dotenv/config";
import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type PositionAccess } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/password";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const DATA_DIR = path.join(process.cwd(), "prisma/seed-data");

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(path.join(DATA_DIR, file), "utf-8")) as T;
}

interface RaceRow {
  name: string;
  leaguesText: string;
  specialRules: string[];
  rerollCost: number;
}

interface PositionRow {
  raceTeamName: string;
  race: string;
  name: string;
  type: string;
  ma: number;
  st: number;
  ag: number;
  pa: number | null;
  av: number;
  cost: number;
  maxQty: number | null;
  innateSkills: string[];
  accessGeneral: PositionAccess;
  accessAgility: PositionAccess;
  accessStrength: PositionAccess;
  accessPassing: PositionAccess;
  accessDevious: PositionAccess;
  accessMutation: PositionAccess;
}

interface StarPlayerRow {
  name: string;
  ma: number;
  st: number;
  ag: number;
  pa: number | null;
  av: number;
  teamRestriction: string;
  skills: string[];
  specialRuleText: string | null;
  cost: number;
  playsFor: string | null;
}

interface SkillRow {
  category: string;
  name: string;
}

interface InducementRow {
  name: string;
  type: string;
  qtyRange: string;
  maxQty: number;
  costPerUnit: number;
  teamRestriction: string;
  description: string;
}

interface SpecialRuleRow {
  name: string;
  description: string | null;
}

interface InjuryTypeRow {
  rollRangeLow: number;
  rollRangeHigh: number;
  name: string;
  effect: string;
  outcome: string;
}

async function seedReferenceData() {
  const races = readJson<RaceRow[]>("races.json");
  for (const r of races) {
    await prisma.race.upsert({
      where: { name: r.name },
      update: {
        leaguesText: r.leaguesText,
        specialRules: r.specialRules,
        rerollCost: r.rerollCost,
      },
      create: {
        name: r.name,
        leaguesText: r.leaguesText,
        specialRules: r.specialRules,
        rerollCost: r.rerollCost,
      },
    });
  }
  console.log(`Seeded ${races.length} races`);

  const skills = readJson<SkillRow[]>("skills.json");
  for (const s of skills) {
    await prisma.skill.upsert({
      where: { name: s.name },
      update: { category: s.category as never },
      create: { name: s.name, category: s.category as never },
    });
  }
  console.log(`Seeded ${skills.length} skills`);

  const positions = readJson<PositionRow[]>("positions.json");
  for (const p of positions) {
    await prisma.position.upsert({
      where: { raceTeamName_name: { raceTeamName: p.raceTeamName, name: p.name } },
      update: {
        race: p.race,
        type: p.type,
        ma: p.ma,
        st: p.st,
        ag: p.ag,
        pa: p.pa,
        av: p.av,
        cost: p.cost,
        maxQty: p.maxQty,
        innateSkills: p.innateSkills,
        accessGeneral: p.accessGeneral,
        accessAgility: p.accessAgility,
        accessStrength: p.accessStrength,
        accessPassing: p.accessPassing,
        accessDevious: p.accessDevious,
        accessMutation: p.accessMutation,
      },
      create: {
        raceTeamName: p.raceTeamName,
        race: p.race,
        name: p.name,
        type: p.type,
        ma: p.ma,
        st: p.st,
        ag: p.ag,
        pa: p.pa,
        av: p.av,
        cost: p.cost,
        maxQty: p.maxQty,
        innateSkills: p.innateSkills,
        accessGeneral: p.accessGeneral,
        accessAgility: p.accessAgility,
        accessStrength: p.accessStrength,
        accessPassing: p.accessPassing,
        accessDevious: p.accessDevious,
        accessMutation: p.accessMutation,
      },
    });
  }
  console.log(`Seeded ${positions.length} positions`);

  const starPlayers = readJson<StarPlayerRow[]>("star_players.json");
  for (const sp of starPlayers) {
    await prisma.starPlayer.upsert({
      where: { name: sp.name },
      update: {
        ma: sp.ma,
        st: sp.st,
        ag: sp.ag,
        pa: sp.pa,
        av: sp.av,
        teamRestriction: sp.teamRestriction,
        skills: sp.skills,
        specialRuleText: sp.specialRuleText,
        cost: sp.cost,
        playsFor: sp.playsFor,
      },
      create: {
        name: sp.name,
        ma: sp.ma,
        st: sp.st,
        ag: sp.ag,
        pa: sp.pa,
        av: sp.av,
        teamRestriction: sp.teamRestriction,
        skills: sp.skills,
        specialRuleText: sp.specialRuleText,
        cost: sp.cost,
        playsFor: sp.playsFor,
      },
    });
  }
  console.log(`Seeded ${starPlayers.length} star players`);

  const inducements = readJson<InducementRow[]>("inducements.json");
  for (const i of inducements) {
    await prisma.inducement.upsert({
      where: { name: i.name },
      update: {
        type: i.type,
        qtyRange: i.qtyRange,
        maxQty: i.maxQty,
        costPerUnit: i.costPerUnit,
        teamRestriction: i.teamRestriction,
        description: i.description,
      },
      create: {
        name: i.name,
        type: i.type,
        qtyRange: i.qtyRange,
        maxQty: i.maxQty,
        costPerUnit: i.costPerUnit,
        teamRestriction: i.teamRestriction,
        description: i.description,
      },
    });
  }
  console.log(`Seeded ${inducements.length} inducements`);

  const specialRules = readJson<SpecialRuleRow[]>("special_rules.json");
  for (const sr of specialRules) {
    await prisma.specialRule.upsert({
      where: { name: sr.name },
      update: { description: sr.description },
      create: { name: sr.name, description: sr.description },
    });
  }
  console.log(`Seeded ${specialRules.length} special rules`);

  const injuryTypes = readJson<InjuryTypeRow[]>("injury_types.json");
  for (const it of injuryTypes) {
    await prisma.injuryType.upsert({
      where: {
        rollRangeLow_rollRangeHigh: {
          rollRangeLow: it.rollRangeLow,
          rollRangeHigh: it.rollRangeHigh,
        },
      },
      update: {
        name: it.name,
        effect: it.effect,
        outcome: it.outcome as never,
      },
      create: {
        rollRangeLow: it.rollRangeLow,
        rollRangeHigh: it.rollRangeHigh,
        name: it.name,
        effect: it.effect,
        outcome: it.outcome as never,
      },
    });
  }
  console.log(`Seeded ${injuryTypes.length} injury types`);
}

async function seedUsersAndDemoLeague() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";
  await prisma.user.upsert({
    where: { email: "admin@lbn.local" },
    update: {},
    create: {
      email: "admin@lbn.local",
      name: "League Admin",
      role: "ADMIN",
      passwordHash: await hashPassword(adminPassword),
    },
  });

  const managerPassword = process.env.SEED_MANAGER_PASSWORD ?? "ChangeMe123!";
  const manager1 = await prisma.user.upsert({
    where: { email: "manager1@lbn.local" },
    update: {},
    create: {
      email: "manager1@lbn.local",
      name: "Coach Bruno",
      role: "MANAGER",
      passwordHash: await hashPassword(managerPassword),
    },
  });
  const manager2 = await prisma.user.upsert({
    where: { email: "manager2@lbn.local" },
    update: {},
    create: {
      email: "manager2@lbn.local",
      name: "Coach Selene",
      role: "MANAGER",
      passwordHash: await hashPassword(managerPassword),
    },
  });

  await prisma.user.upsert({
    where: { email: "spectator@lbn.local" },
    update: {},
    create: {
      email: "spectator@lbn.local",
      name: "Spectator",
      role: "SPECTATOR",
      passwordHash: await hashPassword(managerPassword),
    },
  });

  console.log("Seeded users: admin@lbn.local, manager1@lbn.local, manager2@lbn.local, spectator@lbn.local");

  const existingLeague = await prisma.league.findFirst({
    where: { name: "Old World Classic (Demo)" },
  });
  if (existingLeague) {
    console.log("Demo league already exists, skipping demo league/team/player seed.");
    return;
  }

  const league = await prisma.league.create({
    data: {
      name: "Old World Classic (Demo)",
      season: "Season 1",
      status: "ACTIVE",
      racesAvailable: ["Humans", "Orcs", "Dwarfs", "Bretonnia"],
      teamBudget: 1_000_000,
      scoringWin: 3,
      scoringDraw: 1,
      scoringLoss: 0,
      tiebreakers: ["most_wins", "head_to_head", "td_diff"],
      leagueSystem: "ROUND_ROBIN",
      mvpRules: "One MVP per team per match, awarded by the submitting coach.",
      specialRules: [],
    },
  });

  async function buildTeam(
    name: string,
    race: string,
    managerId: string,
    budget: number,
  ) {
    const positions = await prisma.position.findMany({
      where: { raceTeamName: race },
      orderBy: { cost: "asc" },
    });
    if (positions.length === 0) {
      throw new Error(`No positions found for race/team ${race}`);
    }
    const linemen = positions.filter((p) => p.type === "Lineman");
    const others = positions.filter((p) => p.type !== "Lineman");

    let spent = 0;
    const roster: typeof positions = [];
    for (let i = 0; i < 11 && linemen[i % linemen.length]; i++) {
      const pos = linemen[i % linemen.length]!;
      roster.push(pos);
      spent += pos.cost;
    }
    for (const pos of others.slice(0, 2)) {
      roster.push(pos);
      spent += pos.cost;
    }

    const rerollCost = (await prisma.race.findUnique({ where: { name: race } }))
      ?.rerollCost ?? 60_000;
    const rerolls = 4;
    spent += rerolls * rerollCost;

    const team = await prisma.team.create({
      data: {
        leagueId: league.id,
        managerId,
        name,
        race,
        treasuryBalance: budget - spent,
        rerolls,
        hasApothecary: true,
      },
    });

    for (const pos of roster) {
      await prisma.player.create({
        data: {
          teamId: team.id,
          positionId: pos.id,
          name: `${pos.name} #${Math.floor(Math.random() * 89) + 10}`,
          maCurrent: pos.ma,
          stCurrent: pos.st,
          agCurrent: pos.ag,
          paCurrent: pos.pa,
          avCurrent: pos.av,
          status: "ACTIVE",
        },
      });
      for (const skillName of pos.innateSkills) {
        const skill = await prisma.skill.findUnique({ where: { name: skillName } });
        if (!skill) continue;
        const player = await prisma.player.findFirst({
          where: { teamId: team.id, positionId: pos.id },
          orderBy: { createdAt: "desc" },
        });
        if (!player) continue;
        await prisma.playerSkill.upsert({
          where: { playerId_skillId: { playerId: player.id, skillId: skill.id } },
          update: {},
          create: { playerId: player.id, skillId: skill.id, source: "INNATE" },
        });
      }
    }

    return team;
  }

  const teamA = await buildTeam("Nuln Ironbreakers", "Humans", manager1.id, 1_000_000);
  const teamB = await buildTeam("Karak Hammerfists", "Dwarfs", manager2.id, 1_000_000);

  await prisma.match.create({
    data: {
      leagueId: league.id,
      homeTeamId: teamA.id,
      awayTeamId: teamB.id,
      round: 1,
      format: "LEAGUE",
      status: "SCHEDULED",
      scheduledDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  console.log(`Seeded demo league "${league.name}" with 2 teams and 1 scheduled match`);
}

async function main() {
  await seedReferenceData();
  await seedUsersAndDemoLeague();
}

main()
  .then(async () => {
    await prisma.$disconnect();
    await pool.end();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    await pool.end();
    process.exit(1);
  });
