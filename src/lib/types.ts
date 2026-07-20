export type UserRole = "admin" | "teacher" | "student";
export type OfferingType = "class" | "study_hour";
export type WeekStatus = "draft" | "open" | "closed";

export type School = {
  id: string;
  name: string;
  school_code: string;
  timezone: string;
  active_days: number[];
  created_at: string;
};

export type TimeBlock = {
  id: string;
  school_id: string;
  sort_order: number;
  label: string;
  start_time: string;
  end_time: string;
};

export type Profile = {
  id: string;
  school_id: string;
  role: UserRole;
  display_name: string;
  created_at: string;
};

export type Student = {
  id: string;
  profile_id: string;
  school_id: string;
  login_code: string;
  pin_hash: string;
  grade: string | null;
  created_at: string;
};

export type Offering = {
  id: string;
  school_id: string;
  teacher_id: string;
  title: string;
  type: OfferingType;
  capacity: number;
  active: boolean;
  created_at: string;
};

export type OfferingMeeting = {
  id: string;
  offering_id: string;
  day_of_week: number;
  time_block_id: string;
};

export type SchedulingWeek = {
  id: string;
  school_id: string;
  week_start: string;
  status: WeekStatus;
  created_at: string;
};

export type Enrollment = {
  id: string;
  week_id: string;
  student_id: string;
  day_of_week: number;
  time_block_id: string;
  offering_id: string;
  created_at: string;
  updated_at: string;
};

export type SchedulingRule = {
  id: string;
  school_id: string;
  rule: MaxStudyHoursRule | MinFromSetRule | Record<string, unknown>;
  active: boolean;
  created_at: string;
};

export type MaxStudyHoursRule = {
  type: "max_study_hours";
  scope: "day" | "week";
  max: number;
};

export type MinFromSetRule = {
  type: "min_from_set";
  offering_ids: string[];
  min: number;
  label?: string;
};

export const DAY_NAMES: Record<number, string> = {
  1: "Mon",
  2: "Tue",
  3: "Wed",
  4: "Thu",
  5: "Fri",
  6: "Sat",
  7: "Sun",
};

export const DAY_FULL: Record<number, string> = {
  1: "Monday",
  2: "Tuesday",
  3: "Wednesday",
  4: "Thursday",
  5: "Friday",
  6: "Saturday",
  7: "Sunday",
};
