import fs from "fs";
import path from "path";

// tsx doesn't auto-load .env, and Prisma only reads DATABASE_URL from it. The
// seed also needs SUPABASE_* to create auth users, so load the whole file.
(function loadEnv() {
  const file = path.resolve(process.cwd(), ".env");
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
    if (!m || m[1].startsWith("#")) continue;
    let val = (m[2] ?? "").trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    )
      val = val.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = val;
  }
})();

import { PrismaClient } from "@prisma/client";
import { seedMap } from "./seedMap";
import { seedMetrics } from "./seedMetrics";
import { supabaseAdmin } from "../lib/supabase/admin";
import { generateSchedule } from "../lib/scheduler";
import { checkEligibility } from "../lib/eligibility";
import { dayKey, addDays, toDayString } from "../lib/dates";

const prisma = new PrismaClient();

// Create (or re-password) a Supabase Auth user per seeded employee and return
// email -> auth user id. Auth users live in auth.users, outside our schema, so
// they survive the org reset; we reuse existing ones by email to keep
// authUserId stable and logins working across reseeds. No-op (returns {}) when
// Supabase isn't configured, so the seed still works for a pure-Prisma setup.
async function ensureAuthUsers(emails: string[]): Promise<Record<string, string>> {
  const password = process.env.SUPABASE_SEED_PASSWORD || "TurfDemo123!";
  const out: Record<string, string> = {};
  let admin: ReturnType<typeof supabaseAdmin>;
  try {
    admin = supabaseAdmin();
  } catch (e) {
    console.warn("  Skipping auth users:", e instanceof Error ? e.message : e);
    return out;
  }

  const existing = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      console.warn("  listUsers error:", error.message);
      break;
    }
    for (const u of data.users) if (u.email) existing.set(u.email.toLowerCase(), u.id);
    if (data.users.length < 200) break;
  }

  for (const email of emails) {
    const found = existing.get(email.toLowerCase());
    if (found) {
      await admin.auth.admin.updateUserById(found, { password });
      out[email] = found;
    } else {
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error) {
        console.warn(`  createUser ${email}:`, error.message);
        continue;
      }
      out[email] = data.user.id;
    }
  }
  console.log(
    `  ${Object.keys(out).length}/${emails.length} auth users ready (password from SUPABASE_SEED_PASSWORD).`
  );
  return out;
}

// Demo tenant. Everything below hangs off this organization and course, so a
// second course (or a second org) can be seeded by calling main() again with
// different constants — nothing here assumes a single-course world.
const ORG = { name: "Takasaki Golf Group", slug: "takasaki-golf" };
const COURSE = {
  name: "Ottawa Hunt and Golf Club",
  slug: "ottawa-hunt",
  latitude: 45.3405,
  longitude: -75.6847,
  timezone: "America/Toronto",
  holeCount: 27,
};

async function main() {
  console.log("Resetting demo tenant...");
  // Deleting the organization cascades to its courses and everything under
  // them, so other tenants in the database are left untouched.
  await prisma.organization.deleteMany({ where: { slug: ORG.slug } });

  console.log(`Creating organization "${ORG.name}" and course "${COURSE.name}"...`);
  const org = await prisma.organization.create({ data: ORG });
  const course = await prisma.course.create({
    data: { ...COURSE, orgId: org.id },
  });
  const orgId = org.id;
  const courseId = course.id;

  // -- Levels -------------------------------------------------------------
  console.log("Seeding levels...");
  const levelDefs = [
    { name: "L1 · Trainee", rank: 1, color: "#94a3b8" },
    { name: "L2 · Crew", rank: 2, color: "#38bdf8" },
    { name: "L3 · Specialist", rank: 3, color: "#a855f7" },
    { name: "L4 · Lead / Asst. Super", rank: 4, color: "#f59e0b" },
  ];
  const levels: Record<number, string> = {};
  for (const l of levelDefs) {
    const row = await prisma.level.create({ data: { ...l, orgId } });
    levels[l.rank] = row.id;
  }

  // -- Skills -------------------------------------------------------------
  console.log("Seeding skills...");
  const skillDefs: { name: string; category: string; description?: string }[] = [
    { name: "Mow Greens", category: "Mowing", description: "Walk/triplex mowing of putting surfaces to height." },
    { name: "Mow Tees", category: "Mowing" },
    { name: "Mow Fairways", category: "Mowing" },
    { name: "Mow Rough", category: "Mowing" },
    { name: "Spray Application (Licensed)", category: "Spraying", description: "Requires a valid pesticide applicator license." },
    { name: "Fertilizer Application", category: "Spraying" },
    { name: "Irrigation Repair", category: "Irrigation" },
    { name: "Irrigation Programming", category: "Irrigation" },
    { name: "Hand Watering", category: "Irrigation" },
    { name: "Bunker Raking (Machine)", category: "Bunkers" },
    { name: "Bunker Edging", category: "Bunkers" },
    { name: "Cup Cutting / Hole Change", category: "Course Setup" },
    { name: "Tee Setup", category: "Course Setup" },
    { name: "Detail Trimming", category: "Detail / Hand Work" },
    { name: "Bed Maintenance", category: "Detail / Hand Work" },
    { name: "Reel Grinding / Shop", category: "Equipment" },
    { name: "Heavy Equipment Operation", category: "Equipment" },
  ];
  const skills: Record<string, string> = {};
  for (const s of skillDefs) {
    const row = await prisma.skill.create({ data: { ...s, orgId } });
    skills[s.name] = row.id;
  }

  // -- Course areas -------------------------------------------------------
  console.log("Seeding course areas...");
  const areas: Record<string, string> = {};
  for (let i = 1; i <= 18; i++) {
    const g = await prisma.courseArea.create({
      data: { name: `Green #${i}`, kind: "GREEN", courseId },
    });
    areas[`Green #${i}`] = g.id;
  }
  for (const a of [
    { name: "Fairway #7", kind: "FAIRWAY" as const },
    { name: "Practice Putting Green", kind: "PRACTICE" as const },
    { name: "Driving Range", kind: "PRACTICE" as const },
    { name: "Clubhouse Grounds", kind: "CLUBHOUSE" as const },
  ]) {
    const row = await prisma.courseArea.create({ data: { ...a, courseId } });
    areas[a.name] = row.id;
  }

  // -- Employees ----------------------------------------------------------
  console.log("Seeding employees...");
  type EmpDef = {
    name: string;
    email: string;
    rank: number;
    isManager?: boolean;
    skills: string[];
  };
  const empDefs: EmpDef[] = [
    { name: "Dale Morrow", email: "dale@golfwms.test", rank: 4, isManager: true,
      skills: skillDefs.map((s) => s.name) },
    { name: "Rosa Delgado", email: "rosa@golfwms.test", rank: 4,
      skills: ["Mow Greens", "Mow Tees", "Mow Fairways", "Spray Application (Licensed)", "Fertilizer Application", "Irrigation Programming", "Cup Cutting / Hole Change", "Heavy Equipment Operation"] },
    { name: "Marcus Webb", email: "marcus@golfwms.test", rank: 3,
      skills: ["Spray Application (Licensed)", "Fertilizer Application", "Mow Greens", "Mow Fairways", "Cup Cutting / Hole Change"] },
    { name: "Tina Alvarez", email: "tina@golfwms.test", rank: 3,
      skills: ["Irrigation Repair", "Irrigation Programming", "Hand Watering", "Mow Rough", "Heavy Equipment Operation"] },
    { name: "Sam Okafor", email: "sam@golfwms.test", rank: 3,
      skills: ["Reel Grinding / Shop", "Heavy Equipment Operation", "Mow Fairways", "Mow Rough", "Bunker Raking (Machine)"] },
    { name: "Jake Bishop", email: "jake@golfwms.test", rank: 2,
      skills: ["Mow Greens", "Mow Tees", "Cup Cutting / Hole Change", "Hand Watering"] },
    { name: "Emily Chen", email: "emily@golfwms.test", rank: 2,
      skills: ["Mow Greens", "Mow Tees", "Bunker Edging", "Detail Trimming"] },
    { name: "Luis Romero", email: "luis@golfwms.test", rank: 2,
      skills: ["Mow Fairways", "Mow Rough", "Heavy Equipment Operation", "Bunker Raking (Machine)"] },
    { name: "Priya Nair", email: "priya@golfwms.test", rank: 2,
      skills: ["Mow Tees", "Cup Cutting / Hole Change", "Detail Trimming", "Hand Watering"] },
    { name: "Cody Vance", email: "cody@golfwms.test", rank: 2,
      skills: ["Mow Fairways", "Bunker Raking (Machine)", "Bunker Edging"] },
    { name: "Owen Pratt", email: "owen@golfwms.test", rank: 1,
      skills: ["Bunker Raking (Machine)"] },
    { name: "Maya Foster", email: "maya@golfwms.test", rank: 1, skills: [] },
    { name: "Derek Lang", email: "derek@golfwms.test", rank: 1,
      skills: ["Bunker Raking (Machine)", "Mow Rough"] },
    { name: "Hannah Ruiz", email: "hannah@golfwms.test", rank: 1, skills: [] },
    { name: "Tyler Boone", email: "tyler@golfwms.test", rank: 1,
      skills: ["Bunker Raking (Machine)"] },
    { name: "Grace Kim", email: "grace@golfwms.test", rank: 1, skills: [] },
  ];

  console.log("Ensuring Supabase auth users...");
  const authIds = await ensureAuthUsers(empDefs.map((e) => e.email));

  const employees: { id: string; name: string; rank: number; skillIds: string[] }[] = [];
  for (const e of empDefs) {
    const row = await prisma.employee.create({
      data: {
        orgId,
        name: e.name,
        email: e.email,
        authUserId: authIds[e.email] ?? null,
        levelId: levels[e.rank],
        isManager: e.isManager ?? false,
        department: "TURF",
        skills: {
          create: e.skills.map((sn) => ({
            skillId: skills[sn],
            status: "APPROVED" as const,
          })),
        },
        // Staff work at this course; a second membership row is all it takes
        // to have someone cover another course in the org.
        memberships: {
          create: {
            courseId,
            role: e.isManager ? ("SUPERINTENDENT" as const) : ("STAFF" as const),
          },
        },
      },
    });
    employees.push({
      id: row.id,
      name: e.name,
      rank: e.rank,
      skillIds: e.skills.map((sn) => skills[sn]),
    });
  }

  // -- Tags ---------------------------------------------------------------
  console.log("Seeding tags...");
  const tags: Record<string, string> = {};
  for (const t of [
    { name: "Morning", color: "#0ea5e9" },
    { name: "Tournament Prep", color: "#f43f5e" },
    { name: "Weather-Dependent", color: "#64748b" },
    { name: "Detail", color: "#22c55e" },
  ]) {
    const row = await prisma.tag.create({ data: { ...t, orgId } });
    tags[t.name] = row.id;
  }

  // -- Tasks --------------------------------------------------------------
  console.log("Seeding tasks...");
  const today = dayKey(new Date());
  const tomorrow = addDays(today, 1);

  type TaskDef = {
    title: string;
    description?: string;
    category: string;
    scheduleType: "STANDARD_DAILY" | "ADDITIONAL";
    dueDate?: Date;
    minRank?: number;
    skills?: string[];
    tags?: string[];
    area?: string;
    estMinutes?: number;
    priority?: number;
  };
  const taskDefs: TaskDef[] = [
    { title: "Mow Greens", category: "Mowing", scheduleType: "STANDARD_DAILY",
      minRank: 2, skills: ["Mow Greens"], tags: ["Morning"], estMinutes: 120, priority: 1,
      description: "All 18 greens mowed to daily height before play." },
    { title: "Change Hole Locations", category: "Course Setup", scheduleType: "STANDARD_DAILY",
      minRank: 2, skills: ["Cup Cutting / Hole Change"], tags: ["Morning"], estMinutes: 90, priority: 1 },
    { title: "Mow Tees", category: "Mowing", scheduleType: "STANDARD_DAILY",
      minRank: 2, skills: ["Mow Tees"], tags: ["Morning"], estMinutes: 90 },
    { title: "Mow Fairways", category: "Mowing", scheduleType: "STANDARD_DAILY",
      minRank: 2, skills: ["Mow Fairways"], estMinutes: 150 },
    { title: "Rake Bunkers", category: "Bunkers", scheduleType: "STANDARD_DAILY",
      minRank: 1, skills: ["Bunker Raking (Machine)"], estMinutes: 90 },
    { title: "Set Tee Markers & Accessories", category: "Course Setup", scheduleType: "STANDARD_DAILY",
      minRank: 1, estMinutes: 45 },
    { title: "Blow / Clear Greens & Tees", category: "Detail / Hand Work", scheduleType: "STANDARD_DAILY",
      minRank: 1, tags: ["Detail"], estMinutes: 60 },
    { title: "Empty Trash & Restock Coolers", category: "General Labor", scheduleType: "STANDARD_DAILY",
      minRank: 1, estMinutes: 45 },
    { title: "Hand Water Dry Spots", category: "Irrigation", scheduleType: "STANDARD_DAILY",
      minRank: 2, skills: ["Hand Watering"], tags: ["Weather-Dependent"], estMinutes: 60 },
    // Additional / upcoming
    { title: "Fertilize Fairways", category: "Spraying", scheduleType: "ADDITIONAL",
      dueDate: tomorrow, minRank: 3, skills: ["Fertilizer Application"], tags: ["Weather-Dependent"], priority: 1,
      description: "Granular app across all fairways, weather permitting." },
    { title: "Repair Irrigation Head — #7 Fairway", category: "Irrigation", scheduleType: "ADDITIONAL",
      dueDate: today, minRank: 3, skills: ["Irrigation Repair"], area: "Fairway #7", priority: 1 },
    { title: "Edge Bunkers — Front 9", category: "Bunkers", scheduleType: "ADDITIONAL",
      dueDate: today, minRank: 2, skills: ["Bunker Edging"], tags: ["Detail"], estMinutes: 180 },
    { title: "Topdress Practice Putting Green", category: "Detail / Hand Work", scheduleType: "ADDITIONAL",
      dueDate: tomorrow, minRank: 2, skills: ["Detail Trimming"], area: "Practice Putting Green", tags: ["Tournament Prep"] },
  ];

  const createdTasks: { id: string; def: TaskDef }[] = [];
  for (const t of taskDefs) {
    const row = await prisma.task.create({
      data: {
        courseId,
        title: t.title,
        description: t.description,
        category: t.category,
        scheduleType: t.scheduleType,
        dueDate: t.dueDate,
        minLevelId: t.minRank ? levels[t.minRank] : null,
        courseAreaId: t.area ? areas[t.area] : null,
        estMinutes: t.estMinutes,
        priority: t.priority ?? 2,
        requiredSkills: {
          create: (t.skills ?? []).map((sn) => ({ skillId: skills[sn] })),
        },
        tags: {
          create: (t.tags ?? []).map((tn) => ({ tagId: tags[tn] })),
        },
      },
    });
    createdTasks.push({ id: row.id, def: t });
  }

  // -- Availability + staffing requirements for the next 7 days -----------
  console.log("Seeding availability + staffing targets...");
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const dayStrings = days.map(toDayString);

  // Deterministic pseudo-availability: most people available; a few gaps.
  const availabilitySet = new Set<string>();
  for (let di = 0; di < days.length; di++) {
    for (let ei = 0; ei < employees.length; ei++) {
      const unavailable = (ei * 3 + di * 5) % 11 === 0; // ~9% out
      if (!unavailable) {
        availabilitySet.add(`${dayStrings[di]}|${employees[ei].id}`);
        await prisma.availability.create({
          data: { courseId, employeeId: employees[ei].id, date: days[di], available: true },
        });
      } else {
        await prisma.availability.create({
          data: { courseId, employeeId: employees[ei].id, date: days[di], available: false, note: "Requested off" },
        });
      }
    }
  }

  const targetsByRank: Record<number, number> = { 1: 4, 2: 3, 3: 2, 4: 1 };
  for (let di = 0; di < days.length; di++) {
    for (const rank of [1, 2, 3, 4]) {
      await prisma.staffingRequirement.create({
        data: { courseId, date: days[di], levelId: levels[rank], count: targetsByRank[rank] },
      });
    }
  }

  // -- Generate shifts with the auto-scheduler ----------------------------
  console.log("Generating shifts via auto-scheduler...");
  const requirements = days.flatMap((d, di) =>
    [1, 2, 3, 4].map((rank) => ({
      day: dayStrings[di],
      levelRank: rank,
      count: targetsByRank[rank],
    }))
  );
  const result = generateSchedule({
    days: dayStrings,
    employees: employees.map((e) => ({ id: e.id, name: e.name, levelRank: e.rank })),
    requirements,
    availability: availabilitySet,
  });
  const dayFromString = new Map(dayStrings.map((s, i) => [s, days[i]]));
  for (const s of result.shifts) {
    await prisma.shift.create({
      data: { courseId, employeeId: s.employeeId, date: dayFromString.get(s.day)!, source: "AUTO" },
    });
  }
  console.log(
    `  ${result.shifts.length} shifts created; ${result.shortfalls.length} slot shortfalls.`
  );

  // -- Demo assignments on today's board ----------------------------------
  console.log("Placing demo assignments for today...");
  const todaysShiftEmps = new Set(
    result.shifts.filter((s) => s.day === dayStrings[0]).map((s) => s.employeeId)
  );
  const empLookup = new Map(employees.map((e) => [e.id, e]));
  const todaysBoardTasks = createdTasks.filter(
    (t) =>
      t.def.scheduleType === "STANDARD_DAILY" ||
      (t.def.dueDate && toDayString(t.def.dueDate) === dayStrings[0])
  );
  for (const t of todaysBoardTasks) {
    const minRank = t.def.minRank ?? null;
    const reqSkillIds = (t.def.skills ?? []).map((sn) => skills[sn]);
    const eligibleWorking = employees.filter(
      (e) =>
        todaysShiftEmps.has(e.id) &&
        checkEligibility(
          { levelRank: e.rank, skillIds: e.skillIds },
          { minLevelRank: minRank, requiredSkillIds: reqSkillIds }
        ).eligible
    );
    // Assign up to 2 people to roughly half the tasks so the board isn't full.
    const take = t.def.priority === 1 ? 2 : 1;
    for (const e of eligibleWorking.slice(0, take)) {
      await prisma.assignment.create({
        data: { courseId, date: days[0], taskId: t.id, employeeId: e.id, status: "ASSIGNED" },
      });
    }
    void empLookup;
  }

  // -- A couple of shift trades for the demo ------------------------------
  console.log("Creating sample shift trades...");
  // An L2 giving away a shift a few days out (open for coworkers to claim).
  const emily = employees.find((e) => e.name === "Emily Chen")!;
  const emilyShift = await prisma.shift.findFirst({
    where: { employeeId: emily.id, date: { gte: addDays(today, 2) } },
    orderBy: { date: "asc" },
  });
  if (emilyShift) {
    await prisma.shiftTrade.create({
      data: {
        courseId,
        shiftId: emilyShift.id,
        offeredById: emily.id,
        type: "GIVEAWAY",
        status: "OPEN",
        note: "Doctor's appointment — can anyone cover?",
      },
    });
  }
  // An L1 giveaway already claimed by another eligible L1 who is NOT already
  // working that day, waiting on manager approval.
  const derek = employees.find((e) => e.name === "Derek Lang")!;
  const derekShift = await prisma.shift.findFirst({
    where: { employeeId: derek.id, date: { gte: addDays(today, 1) } },
    orderBy: { date: "asc" },
  });
  if (derekShift) {
    const workingThatDay = new Set(
      result.shifts
        .filter((s) => s.day === toDayString(derekShift.date))
        .map((s) => s.employeeId)
    );
    const claimant = employees.find(
      (e) => e.rank <= derek.rank && e.id !== derek.id && !workingThatDay.has(e.id)
    );
    if (claimant) {
      await prisma.shiftTrade.create({
        data: {
          courseId,
          shiftId: derekShift.id,
          offeredById: derek.id,
          claimedById: claimant.id,
          type: "GIVEAWAY",
          status: "CLAIMED",
          note: "Family event.",
        },
      });
    }
  }

  console.log("Seeding course map + feature types...");
  await seedMap(prisma, { orgId, courseId });

  console.log("Seeding field-data metrics...");
  await seedMetrics(prisma);

  console.log("Seed complete.");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
