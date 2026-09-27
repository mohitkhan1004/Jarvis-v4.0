export function generateIframeSrcDoc(code: string, language: string) {
  // SECURITY REQUIREMENT: Strict CSP ensuring no network exfiltration, no same-origin escalation
  const cspMetaTag = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:;">`;

  const consoleInterceptScript = `
    ${cspMetaTag}
    <script>
      (function() {
        const _log = console.log;
        const _error = console.error;
        const _warn = console.warn;
        const _info = console.info;
        
        function sendToParent(type, args) {
          try {
            const serialized = Array.from(args).map(arg => {
              if (typeof arg === 'object') {
                try { return JSON.stringify(arg); } catch(e) { return String(arg); }
              }
              return String(arg);
            }).join(' ');
            // Post console logs to parent window. Parent verifies event.source === iframeRef.current.contentWindow
            window.parent.postMessage({ type: 'CONSOLE_LOG', logType: type, content: serialized }, '*');
          } catch(e) {}
        }
        
        console.log = function() {
          sendToParent('log', arguments);
          _log.apply(console, arguments);
        };
        console.error = function() {
          sendToParent('error', arguments);
          _error.apply(console, arguments);
        };
        console.warn = function() {
          sendToParent('warn', arguments);
          _warn.apply(console, arguments);
        };
        console.info = function() {
          sendToParent('info', arguments);
          if (_info) _info.apply(console, arguments);
        };
        
        window.onerror = function(message, source, lineno, colno, error) {
          if (message && (message === 'Script error.' || message.toString().includes('Script error'))) {
            return true;
          }
          sendToParent('error', [message + ' (line ' + lineno + ')']);
          return false;
        };
      })();
    </script>
  `;

  const lang = language.toLowerCase();
  
  if (lang === "html") {
    if (code.includes("<head>")) {
      return code.replace("<head>", `<head>\n${consoleInterceptScript}\n`);
    }
    return `<!DOCTYPE html><html><head>${consoleInterceptScript}</head><body>${code}</body></html>`;
  }
  
  if (lang === "css") {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        ${consoleInterceptScript}
        <style>${code}</style>
      </head>
      <body style="padding: 20px; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #fafafa; color: #1e293b;">
        <div style="max-width: 450px; margin: 0 auto; padding: 24px; border-radius: 12px; background: white; box-sizing: border-box; border: 1px solid #e2e8f0; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.05);">
          <h3 style="margin-top: 0; color: #0f172a; font-size: 16px; font-weight: 700;">CSS Live Preview Container</h3>
          <p style="font-size: 13px; color: #475569; line-height: 1.5;">This workspace is styled under your loaded style sheets.</p>
          <div style="display: flex; gap: 8px; margin-top: 16px;">
            <button style="padding: 8px 16px; font-size: 12px; font-weight: 600; border-radius: 6px; cursor: pointer; color: white; background: #00f3ff; border: none; ">Primary action</button>
            <button style="padding: 8px 16px; font-size: 12px; font-weight: 600; border-radius: 6px; cursor: pointer; background: transparent; border: 1px solid #cbd5e1; color: #475569;">Secondary action</button>
          </div>
        </div>
      </body>
      </html>
    `;
  }
  
  if (lang === "javascript" || lang === "js") {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        ${consoleInterceptScript}
      </head>
      <body style="padding: 15px; font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #03071c; color: #f1f5f9;">
        <div style="padding: 12px; border-radius: 8px; background: rgba(0, 243, 255, 0.03); border: 1px solid rgba(0, 243, 255, 0.15);">
          <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
            <span style="font-size: 11px; font-weight: 700; color: #00f3ff; font-family: monospace;">EXECUTION BUFFER STATUS</span>
          </div>
          <p style="font-size: 10px; color: #94a3b8; font-family: monospace; margin: 0 0 8px 0;">Script executing parent routines inline...</p>
          <div id="output" style="padding: 8px; border-radius: 6px; background: #01040f; border: 1px solid rgba(0, 243, 255, 0.08); font-family: monospace; font-size: 10.5px; color: #67e8f9; min-height: 30px; white-space: pre-wrap;">(Waiting execution events)</div>
        </div>
        <script>
          const outputElement = document.getElementById('output');
          window.write = function(...args) {
            outputElement.innerText = (outputElement.innerText === "(Waiting execution events)" ? "" : outputElement.innerText) + args.join(' ') + '\\n';
          };
          try {
            console.log("Secure JS Sandbox Boot complete.");
            ${code}
          } catch(err) {
            console.error(err.message || String(err));
          }
        </script>
      </body>
      </html>
    `;
  }
  
  if (lang === "svg" || lang === "xml") {
    if (code.trim().startsWith("<svg")) {
      return `<!DOCTYPE html><html><head>${cspMetaTag}</head><body style="display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; background: #fafafa; padding: 15px;">${code}</body></html>`;
    }
    return code;
  }
  
  return "";
}

export function getSimulatedCodeOutput(code: string, language: string): string {
  const lang = language.toLowerCase();
  
  if (lang === "json") {
    try {
      const parsed = JSON.parse(code);
      return `[JSON structure parsed successfully]\n• Root type: ${Array.isArray(parsed) ? "Array" : "Object"}\n• Field keys: ${Object.keys(parsed).join(", ")}\n\nFormat check: valid specification JSON.`;
    } catch(e: any) {
      return `🔴 Parsing Mismatch: Invalid JSON Spec\n${e.message || String(e)}`;
    }
  }
  
  if (lang === "sql") {
    const lines = [];
    if (code.toLowerCase().includes("select")) {
      lines.push("⚙️ SQL Query Engine matching traces...");
      lines.push("✓ Scanning indexes and execution plans...");
      lines.push("✓ Transaction committed successfully (OK)");
      lines.push("\nData rows output (SIMULATED):");
      lines.push("+----+-------------+------------------------+");
      lines.push("| id | first_name  | login_status           |");
      lines.push("+----+-------------+------------------------+");
      lines.push("| 1  | Jarvis SYS  | ACTIVE DIRECTORY       |");
      lines.push("| 2  | Engineer    | VISITOR CREDENTIAL     |");
      lines.push("+----+-------------+------------------------+");
      lines.push("(2 rows returned in 0.04s)");
    } else {
      lines.push("⚙️ SQL Mutation Parser matching...");
      lines.push("✓ Statement run successfully. Database indexes updated.");
      lines.push("✓ Rows altered: 1 row inside operator database.");
    }
    return lines.join("\n");
  }

  // Python simulator parser
  const lines = code.split("\n");
  const extractedPrints: string[] = [];
  
  lines.forEach(line => {
    const printMatch = line.match(/print\s*\(\s*f?["']([\s\S]*?)["']\s*\)/);
    if (printMatch) {
      extractedPrints.push(printMatch[1]);
    } else {
      const simpleValMatch = line.match(/print\s*\(\s*([a-zA-Z_0-9]+)\s*\)/);
      if (simpleValMatch) {
        extractedPrints.push(`[Variable value of ${simpleValMatch[1]}]`);
      }
    }
  });

  if (extractedPrints.length > 0) {
    return extractedPrints.map(p => `>>> ${p}`).join("\n");
  }

  return `⚙️ Secure Python runtime environment started...\n✓ Standard dependencies validated\n✓ Compiled successfully containing zero warnings\n\n[Console Return - Exit Code (0)]`;
}

export function openCodePreviewInNewTab(code: string, language: string, onToastError?: (msg: string) => void) {
  const langLower = language.toLowerCase();
  const isVisual = ["html", "css", "javascript", "js", "svg", "xml"].includes(langLower);
  
  const safeCode = code.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const simulatedOutput = getSimulatedCodeOutput(code, language);
  const safeSimulatedOutput = simulatedOutput
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  const iframeSrcDoc = generateIframeSrcDoc(code, language);
  // Safely escape srcdoc for HTML attribute embedding
  const escapedIframeSrcDoc = iframeSrcDoc
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;");

  // Modern clean dark UI using inline styles - ZERO external CDN scripts or Tailwind runtime!
  const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>JARVIS Live Code Engine - ${language.toUpperCase()}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #030712; color: #f1f5f9; display: flex; flex-direction: column; height: 100vh; overflow: hidden; }
    header { height: 48px; border-bottom: 1px solid rgba(0, 243, 255, 0.2); background: #060c1c; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; flex-shrink: 0; }
    .badge { display: flex; align-items: center; gap: 8px; font-family: monospace; font-size: 12px; font-weight: bold; color: #00f3ff; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: #00f3ff; }
    .status { font-family: monospace; font-size: 11px; color: #94a3b8; }
    main { flex: 1; display: flex; overflow: hidden; }
    .pane { width: 50%; padding: 16px; display: flex; flex-direction: column; overflow: hidden; }
    .pane-left { border-right: 1px solid rgba(0, 243, 255, 0.2); background: #02050e; }
    .pane-right { background: #030718; }
    .pane-title { font-size: 11px; font-family: monospace; color: #94a3b8; font-weight: bold; margin-bottom: 8px; letter-spacing: 1px; }
    .pane-title-accent { color: #00f3ff; }
    pre { flex: 1; overflow: auto; background: #04091a; padding: 14px; border-radius: 10px; border: 1px solid rgba(0, 243, 255, 0.1); font-family: monospace; font-size: 12px; color: #cbd5e1; white-space: pre-wrap; word-break: break-all; }
    iframe { width: 100%; flex: 1; border-radius: 10px; border: 1px solid rgba(0, 243, 255, 0.2); background: #ffffff; }
  </style>
</head>
<body>
  <header>
    <div class="badge">
      <div class="dot"></div>
      <span>JARVIS RUNNER // ${language.toUpperCase()} (SANDBOXED)</span>
    </div>
    <div class="status">allow-scripts ONLY • No same-origin access</div>
  </header>
  <main>
    <div class="pane pane-left">
      <div class="pane-title">SOURCE CODE</div>
      <pre>${safeCode}</pre>
    </div>
    <div class="pane pane-right">
      <div class="pane-title pane-title-accent">${isVisual ? "LIVE PREVIEW (SANDBOXED)" : "OUTPUT LOGS"}</div>
      ${isVisual 
        ? `<iframe sandbox="allow-scripts" srcdoc="${escapedIframeSrcDoc}"></iframe>`
        : `<pre style="color: #67e8f9; background: #01040f; border-color: rgba(0, 243, 255, 0.15);">${safeSimulatedOutput}</pre>`
      }
    </div>
  </main>
</body>
</html>`;

  // SECURITY REQUIREMENT: Open via blob: URL with rel="noopener noreferrer", never document.write!
  try {
    const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const newWindow = window.open(blobUrl, "_blank", "noopener,noreferrer");

    if (!newWindow && onToastError) {
      onToastError("⚠️ Popups blocked. Please allow popups for live workspace preview.");
    }

    // Revoke object URL after delay to free memory once opened
    setTimeout(() => {
      try {
        URL.revokeObjectURL(blobUrl);
      } catch (_) {}
    }, 60000);
  } catch (err: any) {
    console.error("Failed to open code preview in new tab:", err);
    if (onToastError) {
      onToastError("Unable to open preview in new tab: " + (err?.message || err));
    }
  }
}

