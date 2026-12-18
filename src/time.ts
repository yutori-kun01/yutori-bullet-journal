// 日付の道具（Obsidian に入っている moment.js）。
// moment の型が手元に無い環境でも型が崩れないよう、使う分だけをここで型づけする。
import { moment as obsidianMoment } from "obsidian";

type Step = "day" | "days" | "month" | "months";
type Span = "day" | "week" | "isoWeek" | "month" | "year";

export interface Moment {
  clone(): Moment;
  add(amount: number, unit: Step): Moment;
  subtract(amount: number, unit: Step): Moment;
  startOf(unit: Span): Moment;
  endOf(unit: Span): Moment;
  format(format?: string): string;
  locale(locale: string): Moment;
  date(): number;
  date(day: number): Moment;
  day(): number;
  month(): number;
  daysInMonth(): number;
  hour(): number;
  isValid(): boolean;
  isoWeekday(): number;
}

interface MomentFn {
  (input?: string | Moment, format?: string, strict?: boolean): Moment;
  locale(): string;
}

export const moment = obsidianMoment as unknown as MomentFn;
