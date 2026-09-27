import { PDFData, PDFSection } from "../components/InteractivePDFCard";

export function parseMarkdownToPdfData(markdownText: string): PDFData & { sections: PDFSection[] } {
  if (!markdownText) {
    return {
      title: "Document Archive",
      subject: "Notes & Document Synthesis",
      author: "JARVIS OS",
      sections: []
    };
  }

  const lines = markdownText.split("\n");
  let title = "Document Archive";
  let subject = "Notes & Summary";
  let author = "JARVIS OS";
  
  // Extract title from first # heading if available
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (trimmed.startsWith("# ")) {
      title = trimmed.replace(/^#\s+/, "").replace(/[*_#`]/g, "").trim();
      break;
    }
  }

  // If no # heading, look for any strong heading or title tag
  if (title === "Document Archive") {
    for (let i = 0; i < Math.min(lines.length, 5); i++) {
      const trimmed = lines[i].trim();
      if (trimmed.startsWith("## ")) {
        title = trimmed.replace(/^##\s+/, "").replace(/[*_#`]/g, "").trim();
        break;
      }
    }
  }

  const rawSections = markdownText.split(/\n(?=#{1,3}\s)/);
  const sections: PDFSection[] = [];

  rawSections.forEach((secText, idx) => {
    const secLines = secText.trim().split("\n");
    if (secLines.length === 0 || !secLines[0].trim()) return;

    let heading = `Section ${idx + 1}`;
    let startLine = 0;

    if (secLines[0].trim().startsWith("#")) {
      heading = secLines[0].trim().replace(/^#{1,4}\s+/, "").replace(/[*_#`]/g, "").trim();
      startLine = 1;
    }

    const contentLines: string[] = [];
    const bulletPoints: string[] = [];
    const tableLines: string[] = [];
    let inTable = false;

    for (let j = startLine; j < secLines.length; j++) {
      const line = secLines[j];
      const trimmedLine = line.trim();

      // Check table
      if (trimmedLine.startsWith("|") && trimmedLine.endsWith("|")) {
        inTable = true;
        tableLines.push(trimmedLine);
        continue;
      } else {
        inTable = false;
      }

      // Check bullet points
      if (/^[-*+]\s+/.test(trimmedLine) || /^\d+\.\s+/.test(trimmedLine)) {
        bulletPoints.push(trimmedLine.replace(/^[-*+]\s+|\d+\.\s+/, "").trim());
        continue;
      }

      if (trimmedLine) {
        contentLines.push(trimmedLine);
      }
    }

    // Parse table if any
    let table: { headers: string[]; rows: string[][] } | undefined = undefined;
    if (tableLines.length >= 2) {
      const headerLine = tableLines[0];
      const headers = headerLine
        .split("|")
        .map(h => h.trim())
        .filter((_, i, arr) => i > 0 && i < arr.length - 1);

      const rows: string[][] = [];
      for (let r = 1; r < tableLines.length; r++) {
        // Skip separator line (|---|---|)
        if (tableLines[r].replace(/[\s|:-]/g, "") === "") continue;
        const cells = tableLines[r]
          .split("|")
          .map(c => c.trim())
          .filter((_, i, arr) => i > 0 && i < arr.length - 1);
        if (cells.length > 0) {
          rows.push(cells);
        }
      }

      if (headers.length > 0 && rows.length > 0) {
        table = { headers, rows };
      }
    }

    sections.push({
      heading,
      content: contentLines.join("\n\n"),
      bulletPoints: bulletPoints.length > 0 ? bulletPoints : undefined,
      table
    });
  });

  // Fallback if no sections were parsed
  if (sections.length === 0) {
    sections.push({
      heading: "Overview",
      content: markdownText
    });
  }

  return {
    title,
    subject,
    author,
    sections
  };
}
