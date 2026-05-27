export interface Profile {
  id: string;
  username: string | null;
  display_name: string | null;
  parent_user_id: string | null;
  employee_id?: string | null;
  department?: string | null;
  pc_number?: string | null;
}
export interface Project { id: string; name: string }
export interface SevakSeva { id: string; name: string }
export interface Seva { id: string; name: string }

export interface SubtaskItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface TaskItem {
  id: string;
  text: string;
  completed: boolean;
  work_date?: string;
  work_entries?: { date: string; start_time: string; end_time: string }[];
  start_date?: string;
  end_date?: string;
  start_time?: string;
  end_time?: string;
  priority?: "low" | "medium" | "high" | "";
  subtasks?: SubtaskItem[];
  isExpanded?: boolean;
  req_issue?: string;
  location?: string;
}

export const parseTasks = (taskString: string | null): TaskItem[] => {
  if (!taskString) return [];
  // Pre-process: fix any [Req/Issue: ...] blocks that span multiple lines (old data)
  const fixedString = taskString.replace(/\[Req\/Issue:\s*([\s\S]*?)\]/gi, (match) => {
    return match.replace(/\r?\n|\r/g, '\\n');
  });
  const lines = fixedString.split(/\r?\n|\r/);
  const items: TaskItem[] = [];

  const extractItem = (rawText: string, completed: boolean): TaskItem => {
    let work_date = "";
    const work_entries: { date: string; start_time: string; end_time: string }[] = [];
    let start_date = "";
    let end_date = "";
    let start_time = "";
    let end_time = "";
    let priority: "low" | "medium" | "high" | "" = "";
    
    // Parse priority
    const priorityMatch = rawText.match(/\[Priority:\s*(low|medium|high)\]/i);
    if (priorityMatch) {
      priority = priorityMatch[1].toLowerCase() as any;
    }
    
    // Parse requirement/issue faced
    let req_issue = "";
    const reqIssueMatch = rawText.match(/\[Req\/Issue:\s*([\s\S]+?)\]/i);
    if (reqIssueMatch) {
      req_issue = reqIssueMatch[1].trim().replace(/\\n/g, '\n');
    }
    
    // Parse location
    let location = "";
    const locationMatch = rawText.match(/\[Location:\s*([^\]]+)\]/i);
    if (locationMatch) {
      location = locationMatch[1].trim();
    }
    
    // Clean priority, req_issue, and location out of the text
    let cleanText = rawText
      .replace(/\s*\[Priority:\s*(low|medium|high)\]/i, "")
      .replace(/\s*\[Req\/Issue:\s*([\s\S]+?)\]/i, "")
      .replace(/\s*\[Location:\s*([^\]]+)\]/i, "")
      .trim();

    // Match parenthetical block at the end that contains Work:, Start:, or End:
    const parenMatch = cleanText.match(/\s*\(([^)]*(?:Work:|Start:|End:)[^)]*)\)\s*$/i);
    if (parenMatch) {
      const inside = parenMatch[1];
      cleanText = cleanText.slice(0, parenMatch.index).trim();
      const parts = inside.split(",");
      for (const part of parts) {
        const trimmedPart = part.trim();
        if (trimmedPart.toLowerCase().startsWith("start:")) {
          const val = trimmedPart.slice(6).trim();
          const dateM = val.match(/\d{4}-\d{2}-\d{2}/);
          const timeM = val.match(/\d{1,2}:\d{2}/);
          if (dateM) start_date = dateM[0];
          if (timeM) start_time = timeM[0];
        } else if (trimmedPart.toLowerCase().startsWith("end:")) {
          const val = trimmedPart.slice(4).trim();
          const dateM = val.match(/\d{4}-\d{2}-\d{2}/);
          const timeM = val.match(/\d{1,2}:\d{2}/);
          if (dateM) end_date = dateM[0];
          if (timeM) end_time = timeM[0];
        } else if (trimmedPart.toLowerCase().startsWith("work:")) {
          const val = trimmedPart.slice(5).trim();
          const dateM = val.match(/\d{4}-\d{2}-\d{2}/);
          const timeRangeM = val.match(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/);
          let wDate = dateM ? dateM[0] : "";
          let wStart = "";
          let wEnd = "";
          if (timeRangeM) {
            wStart = timeRangeM[1];
            wEnd = timeRangeM[2];
          } else {
            const timeM = val.match(/\d{1,2}:\d{2}/);
            if (timeM) wStart = timeM[0];
          }
          if (wDate) {
            work_entries.push({ date: wDate, start_time: wStart, end_time: wEnd });
          }
        }
      }
    }

    if (work_entries.length > 0) {
      work_date = work_entries[0].date;
    }

    return {
      id: Math.random().toString(36).substring(2, 9),
      text: cleanText,
      completed,
      work_date,
      work_entries,
      start_date,
      end_date,
      start_time,
      end_time,
      priority,
      subtasks: [],
      isExpanded: false,
      req_issue,
      location
    };
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Check if subtask (starts with leading whitespace and a bullet like "-" or "*")
    const isSubtaskLine = /^\s+[-*+]\s*\[([ xX])\]\s*(.*)$/.test(line) || /^\s+[-*+]\s*(.*)$/.test(line);
    if (isSubtaskLine && items.length > 0) {
      const matchCheckbox = line.match(/^\s+[-*+]\s*\[([ xX])\]\s*(.*)$/);
      const matchBullet = line.match(/^\s+[-*+]\s*(.*)$/);
      let subtext = "";
      let subcompleted = false;
      if (matchCheckbox) {
        subcompleted = matchCheckbox[1].toLowerCase() === "x";
        subtext = matchCheckbox[2].trim();
      } else if (matchBullet) {
        subtext = matchBullet[1].trim();
      }
      
      if (subtext) {
        items[items.length - 1].subtasks!.push({
          id: Math.random().toString(36).substring(2, 9),
          text: subtext,
          completed: subcompleted
        });
      }
      continue;
    }

    const matchCheckboxWithNumber = trimmed.match(/^\d+\.\s*\[([ xX])\]\s*(.*)$/);
    const matchCheckboxWithBullet = trimmed.match(/^[-*]\s*\[([ xX])\]\s*(.*)$/);
    const matchCheckboxOnly = trimmed.match(/^\[([ xX])\]\s*(.*)$/);
    const matchNumberOnly = trimmed.match(/^\d+\.\s*(.*)$/);

    if (matchCheckboxWithNumber) {
      items.push(extractItem(matchCheckboxWithNumber[2], matchCheckboxWithNumber[1].toLowerCase() === "x"));
    } else if (matchCheckboxWithBullet) {
      items.push(extractItem(matchCheckboxWithBullet[2], matchCheckboxWithBullet[1].toLowerCase() === "x"));
    } else if (matchCheckboxOnly) {
      items.push(extractItem(matchCheckboxOnly[2], matchCheckboxOnly[1].toLowerCase() === "x"));
    } else if (matchNumberOnly) {
      items.push(extractItem(matchNumberOnly[1], false));
    } else {
      items.push(extractItem(trimmed, false));
    }
  }

  if (items.length === 0 && taskString.trim()) {
    items.push(extractItem(taskString.trim(), false));
  }

  return items;
};

export const formatTasks = (tasks: TaskItem[]): string => {
  return tasks
    .map((t, idx) => {
      const parts = [];
      if (t.work_entries && t.work_entries.length > 0) {
        for (const we of t.work_entries) {
          if (we.date) {
            let timeStr = "";
            if (we.start_time && we.end_time) {
              timeStr = ` ${we.start_time}-${we.end_time}`;
            } else if (we.start_time) {
              timeStr = ` ${we.start_time}`;
            }
            parts.push(`Work: ${we.date}${timeStr}`);
          }
        }
      } else if (t.work_date) {
        parts.push(`Work: ${t.work_date}`);
      }

      if (t.start_date && t.start_time) {
        parts.push(`Start: ${t.start_date} ${t.start_time}`);
      } else if (t.start_date) {
        parts.push(`Start: ${t.start_date}`);
      } else if (t.start_time) {
        parts.push(`Start: ${t.start_time}`);
      }

      if (t.end_date && t.end_time) {
        parts.push(`End: ${t.end_date} ${t.end_time}`);
      } else if (t.end_date) {
        parts.push(`End: ${t.end_date}`);
      } else if (t.end_time) {
        parts.push(`End: ${t.end_time}`);
      }

      let suffix = "";
      if (parts.length > 0) {
        suffix = ` (${parts.join(", ")})`;
      }
      
      let priorityStr = "";
      if (t.priority) {
        priorityStr = ` [Priority: ${t.priority.charAt(0).toUpperCase() + t.priority.slice(1)}]`;
      }
      
      let reqIssueStr = "";
      if (t.req_issue) {
        reqIssueStr = ` [Req/Issue: ${t.req_issue.trim().replace(/\r?\n|\r/g, '\\n')}]`;
      }
      
      let locationStr = "";
      if (t.location) {
        locationStr = ` [Location: ${t.location.trim()}]`;
      }
      
      const mainTaskLine = `${idx + 1}. [${t.completed ? "x" : " "}] ${t.text.trim()}${suffix}${priorityStr}${reqIssueStr}${locationStr}`;
      
      if (t.subtasks && t.subtasks.length > 0) {
        const subtaskLines = t.subtasks.map(
          st => `   - [${st.completed ? "x" : " "}] ${st.text.trim()}`
        ).join("\n");
        return `${mainTaskLine}\n${subtaskLines}`;
      }
      
      return mainTaskLine;
    })
    .join("\n");
};

export interface Entry {
  id: string;
  entry_date: string;
  project_id: string | null;
  sevak_seva_id: string | null;
  seva_type_id: string | null;
  task: string | null;
  start_time: string | null;
  end_time: string | null;
  total_hours: number | null;
  created_by: string;
  assigned_to: string;
  is_pinned: boolean;
  start_date: string | null;
  end_date: string | null;
  location: string | null;
}

export interface BreakItem {
  start: string; // ISO string
  end: string | null; // ISO string or null
}

export interface Attendance {
  id: string;
  user_id: string;
  date: string; // YYYY-MM-DD
  status: "not_started" | "working" | "on_break" | "finished" | "absent";
  punch_in: string | null; // ISO string
  punch_out: string | null; // ISO string
  breaks: BreakItem[];
  total_break_minutes: number;
  worked_hours: number | null;
  last_activity_at?: string | null; // ISO string
  created_at?: string;
  updated_at?: string;
}

