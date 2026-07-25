// Shared rules for who can do what. Used by the scheduling board (to flag
// under-qualified assignments) and by the trade system.

export interface EligEmployee {
  levelRank: number;
  skillIds: string[]; // approved skill ids
}

export interface EligTask {
  minLevelRank: number | null;
  requiredSkillIds: string[];
}

export interface EligibilityResult {
  eligible: boolean;
  meetsLevel: boolean;
  missingSkillIds: string[];
}

// Does an employee meet a task's level minimum and hold every required skill?
export function checkEligibility(
  emp: EligEmployee,
  task: EligTask
): EligibilityResult {
  const meetsLevel =
    task.minLevelRank == null || emp.levelRank >= task.minLevelRank;
  const have = new Set(emp.skillIds);
  const missingSkillIds = task.requiredSkillIds.filter((s) => !have.has(s));
  return {
    eligible: meetsLevel && missingSkillIds.length === 0,
    meetsLevel,
    missingSkillIds,
  };
}

// Trade eligibility: a coworker may take a shift only if they are the same
// overall level or lower than the person giving it up.
export function canTakeShift(
  takerLevelRank: number,
  giverLevelRank: number
): boolean {
  return takerLevelRank <= giverLevelRank;
}
