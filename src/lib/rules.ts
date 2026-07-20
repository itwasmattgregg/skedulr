import type {
  Enrollment,
  MaxStudyHoursRule,
  MinFromSetRule,
  Offering,
  SchedulingRule,
} from "@/lib/types";

export function evaluateMinFromSet(
  rules: SchedulingRule[],
  enrollments: Enrollment[],
  offeringsById: Map<string, Offering>,
): { rule: MinFromSetRule; current: number; met: boolean; label: string }[] {
  return rules
    .filter((r) => r.active && (r.rule as MinFromSetRule).type === "min_from_set")
    .map((r) => {
      const rule = r.rule as MinFromSetRule;
      const selected = new Set(enrollments.map((e) => e.offering_id));
      const current = rule.offering_ids.filter((id) => selected.has(id)).length;
      const names = rule.offering_ids
        .map((id) => offeringsById.get(id)?.title)
        .filter(Boolean);
      return {
        rule,
        current,
        met: current >= rule.min,
        label:
          rule.label ||
          `At least ${rule.min} of: ${names.slice(0, 5).join(", ")}${names.length > 5 ? "…" : ""}`,
      };
    });
}

export function studyHourCounts(
  enrollments: Enrollment[],
  offeringsById: Map<string, Offering>,
): { day: Record<number, number>; week: number } {
  const day: Record<number, number> = {};
  let week = 0;
  for (const e of enrollments) {
    const o = offeringsById.get(e.offering_id);
    if (o?.type !== "study_hour") continue;
    week += 1;
    day[e.day_of_week] = (day[e.day_of_week] || 0) + 1;
  }
  return { day, week };
}

export function getMaxStudyRules(rules: SchedulingRule[]): MaxStudyHoursRule[] {
  return rules
    .filter(
      (r) => r.active && (r.rule as MaxStudyHoursRule).type === "max_study_hours",
    )
    .map((r) => r.rule as MaxStudyHoursRule);
}

export function wouldViolateStudyMax(
  rules: SchedulingRule[],
  enrollments: Enrollment[],
  offeringsById: Map<string, Offering>,
  dayOfWeek: number,
  timeBlockId: string,
  offering: Offering,
): string | null {
  if (offering.type !== "study_hour") return null;

  const withoutSlot = enrollments.filter(
    (e) => !(e.day_of_week === dayOfWeek && e.time_block_id === timeBlockId),
  );
  const counts = studyHourCounts(withoutSlot, offeringsById);

  for (const rule of getMaxStudyRules(rules)) {
    if (rule.scope === "day" && (counts.day[dayOfWeek] || 0) + 1 > rule.max) {
      return `Max ${rule.max} study hour(s) per day`;
    }
    if (rule.scope === "week" && counts.week + 1 > rule.max) {
      return `Max ${rule.max} study hour(s) per week`;
    }
  }
  return null;
}
