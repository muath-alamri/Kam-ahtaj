export interface Grade { g: string; min: number; points: number }
/** English is always there; other languages are keyed by code, such as ar or fr. */
export type Names = { en: string } & Record<string, string>;
export interface Scale {
  id?: string; name?: Names; country?: string; max: number; fixed?: boolean; note?: string;
  /** Letter of the lowest passing grade, when it isn't the one just above the last. */
  pass?: string;
  /** Best grade first, ending with the failing grade (min 0). */
  grades: Grade[];
  sources?: { name: Names; url: string; checked: string }[];
}
export interface Course { h: number; got: number; of: number; t: number; curve?: number; lock?: boolean }
export interface Need { status: 'safe' | 'need' | 'no'; marks: number; rest: number; share: number | null }
export interface Semester { hours: number; points: number; gpa: number | null }
export interface Plan { status: 'ok' | 'no'; picks: number[]; gpa: number | null; semester: number | null; peak: number; marks: number }
export interface Move { course: number; to: number; extra: number; gain: number; rate: number }

export interface Pace { hours: number; gpa: number; load: number; avg: number }

export const SCALES: Scale[];
export function passIndex(scale: Scale): number;
export function need(got: number, of: number, min: number): Need;
export function needFor(scale: Scale, grade: number, course: Course): Need;
export function gradeMin(scale: Scale, grade: number, course?: Pick<Course, 'curve'>): number;
export function bestReachable(scale: Scale, course: Course): number;
export function fromParts(parts: { got: number | null; out: number; weight: number }[]): { got: number; of: number };
export function semester(scale: Scale, courses: Course[], picks?: number[]): Semester;
export function cumulative(prevHours: number, prevGpa: number, semester: Semester): number | null;
export function required(scale: Scale, prevHours: number, prevGpa: number, hours: number, goal: number): { gpa: number; status: 'safe' | 'need' | 'no' } | null;
export function plan(scale: Scale, courses: Course[], options: { prevHours?: number; prevGpa?: number; goal: number; floor?: number }): Plan;
export function nextMove(scale: Scale, courses: Course[], options: { prevHours?: number }): Move | null;
export function semestersTo(options: Pace & { goal: number }): number | null;
export function climb(pace: Pace, semesters: number): (number | null)[];
