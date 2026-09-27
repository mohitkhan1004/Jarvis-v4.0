/**
 * Utility functions for memory timestamp formatting and handling.
 */

export function formatCurrentMemoryTimestamp(date: Date = new Date()): string {
  const dateStr = date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const timeStr = date.toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${dateStr} • ${timeStr}`;
}

export interface FormattedMemoryTime {
  date: string;
  time: string;
  full: string;
}

export function formatMemoryTimestamp(mem: any): FormattedMemoryTime {
  if (!mem) {
    return { date: "Archived", time: "", full: "Archived" };
  }

  let dateObj: Date | null = null;

  // 1. Check numeric createdAt
  if (typeof mem.createdAt === "number" && !isNaN(mem.createdAt) && mem.createdAt > 0) {
    const d = new Date(mem.createdAt);
    if (!isNaN(d.getTime())) {
      dateObj = d;
    }
  }

  // 2. Check string createdAt (e.g. ISO string)
  if (!dateObj && typeof mem.createdAt === "string" && mem.createdAt.trim()) {
    const d = new Date(mem.createdAt);
    if (!isNaN(d.getTime())) {
      dateObj = d;
    }
  }

  // 3. Check updatedAt (ISO string from Firestore)
  if (!dateObj && mem.updatedAt) {
    const d = new Date(mem.updatedAt);
    if (!isNaN(d.getTime())) {
      dateObj = d;
    }
  }

  // 4. Check epoch timestamp embedded in mem.id (e.g. "mem-1726746250123" or "mem-1726746250123-abc4")
  if (!dateObj && typeof mem.id === "string") {
    const match = mem.id.match(/\b(1[6-9]\d{11,12})\b/);
    if (match) {
      const ms = parseInt(match[1], 10);
      const d = new Date(ms);
      if (!isNaN(d.getTime())) {
        dateObj = d;
      }
    }
  }

  // 5. Check if mem.timestamp already contains both date and time (e.g. includes "•" or ":" or "at")
  if (typeof mem.timestamp === "string" && mem.timestamp.trim()) {
    const raw = mem.timestamp.trim();
    if (raw.includes("•")) {
      const parts = raw.split("•").map((s: string) => s.trim());
      if (parts.length >= 2) {
        return {
          date: parts[0],
          time: parts[1],
          full: raw,
        };
      }
    }

    if (raw.includes(":") && (raw.includes("/") || raw.includes("-") || raw.includes(","))) {
      const parsed = Date.parse(raw);
      if (!isNaN(parsed)) {
        dateObj = new Date(parsed);
      }
    } else if (!dateObj) {
      // Just a date string like "9/19/2026" without time
      const parsed = Date.parse(raw);
      if (!isNaN(parsed)) {
        const d = new Date(parsed);
        const dateStr = d.toLocaleDateString(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        });
        return {
          date: dateStr,
          time: "",
          full: dateStr,
        };
      }
    }
  }

  if (dateObj) {
    const dateStr = dateObj.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    const timeStr = dateObj.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    return {
      date: dateStr,
      time: timeStr,
      full: `${dateStr} • ${timeStr}`,
    };
  }

  // Fallback to whatever string is present
  const fallback = String(mem.timestamp || "Archived");
  return {
    date: fallback,
    time: "",
    full: fallback,
  };
}
