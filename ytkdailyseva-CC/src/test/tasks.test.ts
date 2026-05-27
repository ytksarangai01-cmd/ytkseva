import { describe, it, expect } from "vitest";
import { parseTasks, formatTasks, TaskItem } from "../pages/Entries";

describe("task serialization and parsing", () => {
  it("should parse tasks without metadata correctly", () => {
    const raw = "1. [ ] Buy groceries\n2. [x] Clean the room";
    const parsed = parseTasks(raw);

    expect(parsed).toHaveLength(2);
    expect(parsed[0].text).toBe("Buy groceries");
    expect(parsed[0].completed).toBe(false);
    expect(parsed[0].work_date).toBe("");
    expect(parsed[0].start_date).toBe("");

    expect(parsed[1].text).toBe("Clean the room");
    expect(parsed[1].completed).toBe(true);
  });

  it("should parse and format tasks with start and end dates/times correctly", () => {
    const raw = "1. [ ] Coordinate event (Start: 2026-05-21 09:00, End: 2026-05-21 18:00) [Priority: High]";
    const parsed = parseTasks(raw);

    expect(parsed).toHaveLength(1);
    expect(parsed[0].text).toBe("Coordinate event");
    expect(parsed[0].completed).toBe(false);
    expect(parsed[0].start_date).toBe("2026-05-21");
    expect(parsed[0].start_time).toBe("09:00");
    expect(parsed[0].end_date).toBe("2026-05-21");
    expect(parsed[0].end_time).toBe("18:00");
    expect(parsed[0].priority).toBe("high");

    const formatted = formatTasks(parsed);
    expect(formatted).toBe(raw);
  });

  it("should parse and format tasks with work_date correctly", () => {
    const raw = "1. [ ] Draft proposal (Work: 2026-05-20, Start: 2026-05-21 10:00, End: 2026-05-21 12:00) [Priority: Medium]";
    const parsed = parseTasks(raw);

    expect(parsed).toHaveLength(1);
    const task = parsed[0];
    expect(task.text).toBe("Draft proposal");
    expect(task.completed).toBe(false);
    expect(task.work_date).toBe("2026-05-20");
    expect(task.start_date).toBe("2026-05-21");
    expect(task.start_time).toBe("10:00");
    expect(task.end_date).toBe("2026-05-21");
    expect(task.end_time).toBe("12:00");
    expect(task.priority).toBe("medium");

    const formatted = formatTasks(parsed);
    expect(formatted).toBe(raw);
  });

  it("should handle formatting when only work_date is set", () => {
    const tasks: TaskItem[] = [
      {
        id: "1",
        text: "Just work date",
        completed: false,
        work_date: "2026-05-25",
        priority: "low"
      }
    ];

    const formatted = formatTasks(tasks);
    expect(formatted).toBe("1. [ ] Just work date (Work: 2026-05-25) [Priority: Low]");

    const parsed = parseTasks(formatted);
    expect(parsed[0].text).toBe("Just work date");
    expect(parsed[0].work_date).toBe("2026-05-25");
    expect(parsed[0].start_date).toBe("");
    expect(parsed[0].end_date).toBe("");
    expect(parsed[0].priority).toBe("low");
  });

  it("should parse and format tasks with multiple work entries correctly", () => {
    const raw = "1. [ ] Complex task (Work: 2026-05-21 09:00-12:00, Work: 2026-05-22 14:00-17:00, Start: 2026-05-21 09:00) [Priority: High]";
    const parsed = parseTasks(raw);

    expect(parsed).toHaveLength(1);
    const task = parsed[0];
    expect(task.text).toBe("Complex task");
    expect(task.completed).toBe(false);
    expect(task.work_entries).toHaveLength(2);
    expect(task.work_entries![0].date).toBe("2026-05-21");
    expect(task.work_entries![0].start_time).toBe("09:00");
    expect(task.work_entries![0].end_time).toBe("12:00");
    expect(task.work_entries![1].date).toBe("2026-05-22");
    expect(task.work_entries![1].start_time).toBe("14:00");
    expect(task.work_entries![1].end_time).toBe("17:00");
    expect(task.work_date).toBe("2026-05-21");
    expect(task.start_date).toBe("2026-05-21");
    expect(task.start_time).toBe("09:00");
    expect(task.priority).toBe("high");

    const formatted = formatTasks(parsed);
    expect(formatted).toBe(raw);
  });

  it("should parse and format tasks with requirement/issue faced correctly", () => {
    const raw = "1. [ ] Fix bug (Work: 2026-05-21) [Priority: High] [Req/Issue: Database connection failed on startup]";
    const parsed = parseTasks(raw);

    expect(parsed).toHaveLength(1);
    const task = parsed[0];
    expect(task.text).toBe("Fix bug");
    expect(task.completed).toBe(false);
    expect(task.work_date).toBe("2026-05-21");
    expect(task.priority).toBe("high");
    expect(task.req_issue).toBe("Database connection failed on startup");

    const formatted = formatTasks(parsed);
    expect(formatted).toBe(raw);
  });
});
