export type ProgrammingAwardProfile = Record<string, unknown>;

export type ProgrammingAwardDecision =
  | { kind: "missing-profile" }
  | { kind: "not-eligible" }
  | {
      kind: "already-awarded";
      profile: ProgrammingAwardProfile;
      totalXp: number;
      solvedProblemCount: number;
    }
  | {
      kind: "awarded";
      profile: ProgrammingAwardProfile;
      xpAwarded: number;
      totalXp: number;
      solvedProblemCount: number;
    };

function asSolvedMap(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function countSolved(value: Record<string, unknown>): number {
  return Object.values(value).filter((solved) => solved === true).length;
}

export function applyProgrammingAward(
  profile: ProgrammingAwardProfile | null,
  problemId: string,
  reward: number,
): ProgrammingAwardDecision {
  if (!profile) return { kind: "missing-profile" };
  if (profile.role !== "student" || profile.banned === true || profile.suspended === true) {
    return { kind: "not-eligible" };
  }

  const solved = asSolvedMap(profile.programmingSolved);
  const currentXp =
    typeof profile.xp === "number" && Number.isFinite(profile.xp) && profile.xp >= 0
      ? Math.floor(profile.xp)
      : 0;

  if (solved[problemId] === true) {
    return {
      kind: "already-awarded",
      profile,
      totalXp: currentXp,
      solvedProblemCount: countSolved(solved),
    };
  }

  const nextSolved = { ...solved, [problemId]: true };
  const totalXp = currentXp + reward;
  return {
    kind: "awarded",
    profile: {
      ...profile,
      xp: totalXp,
      programmingSolved: nextSolved,
    },
    xpAwarded: reward,
    totalXp,
    solvedProblemCount: countSolved(nextSolved),
  };
}
