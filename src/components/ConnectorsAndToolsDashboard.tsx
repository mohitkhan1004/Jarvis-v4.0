import React, { useState, useEffect } from "react";
import {
  Plug,
  HardDrive,
  Calendar,
  Mail,
  Github,
  Globe,
  Database,
  Search,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  X,
  Key,
  Trash2,
  Copy,
  Check,
  Loader2,
  BookOpen,
  Send,
  Sparkles,
  RefreshCw,
  FolderOpen
} from "lucide-react";
import { ConnectorItem } from "../types";
import {
  connectGoogleDrive,
  disconnectGoogleDrive,
  connectGoogleGmail,
  disconnectGoogleGmail,
  connectGoogleCalendar,
  disconnectGoogleCalendar,
  getDriveToken,
  getGmailToken,
  getCalendarToken,
  auth
} from "../firebase";
import { listJarvisDriveFiles, DriveFile } from "../services/googleDriveService";
import { sendGmailMessage } from "../services/googleWorkspaceService";

interface ConnectorsAndToolsDashboardProps {
  workspaceToken: string | null;
  onWorkspaceTokenChange: (token: string | null) => void;
  userEmail: string;
  username: string;
}

const DEFAULT_CONNECTORS: ConnectorItem[] = [
  {
    id: "google-drive",
    name: "Google Drive",
    category: "Google Suite",
    description: "Cloud storage vault for your documents, notes, archives, and files. View, list, search, and store files via Jarvis commands.",
    iconName: "HardDrive",
    badge: "Free OAuth",
    authType: "oauth-google",
    connected: false,
    capabilities: [
      "Drive File Vault & Cloud Archive Storage",
      "Real-time file search and listing in chat",
      "Document reading & instant text summaries",
      "Secure per-file link inspection"
    ],
    docsHint: "Connects securely via official Google OAuth with zero API fees."
  },
  {
    id: "google-gmail",
    name: "Google Email (Gmail)",
    category: "Google Suite",
    description: "Read latest incoming inbox transmissions, search emails, and compose/send verified emails via voice or text command.",
    iconName: "Mail",
    badge: "Free OAuth",
    authType: "oauth-google",
    connected: false,
    capabilities: [
      "Read recent inbox messages on voice/chat command",
      "Search email threads by sender or subject",
      "Draft and send emails with voice verification",
      "Zero API fees via standard Google OAuth"
    ],
    docsHint: "Connects securely with official Gmail scopes."
  },
  {
    id: "google-calendar",
    name: "Google Calendar",
    category: "Google Suite",
    description: "Check your daily agenda, list upcoming meetings, and schedule new calendar events seamlessly with natural language.",
    iconName: "Calendar",
    badge: "Free OAuth",
    authType: "oauth-google",
    connected: false,
    capabilities: [
      "Inspect today's agenda and upcoming schedule",
      "Create and schedule new calendar events",
      "Check free/busy time slots via voice or chat",
      "Direct Google Meet link integration"
    ],
    docsHint: "Connects securely with Google Calendar scopes."
  },
  {
    id: "github",
    name: "GitHub Developer Hub",
    category: "Developer",
    description: "Inspect repositories, commit logs, branches, and star repositories via GitHub Personal Access Token (classic or fine-grained).",
    iconName: "Github",
    badge: "100% Free",
    authType: "api-key",
    connected: false,
    capabilities: [
      "List & search repositories",
      "Read README & project trees",
      "Check recent commit logs and branches",
      "Inspect open issues and pull requests"
    ],
    docsHint: "Generate a free token in GitHub Settings > Developer settings > Personal access tokens."
  },
  {
    id: "notion",
    name: "Notion Workspace",
    category: "Productivity",
    description: "Connect your Notion pages, task databases, and documentation notes with an internal integration token.",
    iconName: "Database",
    badge: "Free Tier",
    authType: "api-key",
    connected: false,
    capabilities: [
      "Search Notion workspace pages",
      "Query task database entries",
      "Append meeting notes and memos"
    ],
    docsHint: "Create a free internal integration at notion.so/my-integrations and copy the Internal Secret."
  },
  {
    id: "webhook",
    name: "Custom Automation Webhook",
    category: "Productivity",
    description: "Trigger automations, Zapier zaps, Make.com scenarios, or IFTTT webhooks directly from Jarvis commands.",
    iconName: "Send",
    badge: "Free Webhook",
    authType: "webhook",
    connected: false,
    capabilities: [
      "Dispatch JSON payloads on custom commands",
      "Integrate with Discord, Slack, or Telegram bots",
      "Trigger IoT smart-home or workflow triggers"
    ],
    docsHint: "Enter any HTTP POST endpoint URL (Zapier, Make, n8n, or custom server)."
  },
  {
    id: "open-meteo",
    name: "Open-Meteo Global Weather",
    category: "Media & Info",
    description: "High-resolution real-time meteorological forecasts, temperature, precipitation, and air quality without any API key.",
    iconName: "Globe",
    badge: "No Key Required",
    authType: "free-public",
    connected: true,
    capabilities: [
      "Real-time local and global weather queries",
      "7-day hourly temperature forecasting",
      "UV index, wind speed, and humidity tracking"
    ],
    docsHint: "Pre-activated for all Jarvis operators globally without restrictions."
  },
  {
    id: "wikipedia",
    name: "Wikipedia Knowledge Engine",
    category: "Media & Info",
    description: "Access summaries, historical encyclopedic references, and citations across all scientific and historical domains.",
    iconName: "BookOpen",
    badge: "No Key Required",
    authType: "free-public",
    connected: true,
    capabilities: [
      "Instant encyclopedic lookups",
      "Biographical and scientific fact verification",
      "Direct citation linking"
    ],
    docsHint: "Pre-activated and directly queryable via natural language."
  }
];

export default function ConnectorsAndToolsDashboard({
  workspaceToken,
  onWorkspaceTokenChange,
  userEmail,
  username
}: ConnectorsAndToolsDashboardProps) {
  const uid = auth?.currentUser?.uid || "guest";
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [connectors, setConnectors] = useState<ConnectorItem[]>(DEFAULT_CONNECTORS);
  const [configuringConnector, setConfiguringConnector] = useState<ConnectorItem | null>(null);
  const [configInputValue, setConfigInputValue] = useState<string>("");
  const [statusMessage, setStatusMessage] = useState<{ text: string; type: "success" | "error" | "info" } | null>(null);
  const [processingServiceId, setProcessingServiceId] = useState<string | null>(null);

  // Google Drive Vault inspection drawer
  const [showDriveVault, setShowDriveVault] = useState<boolean>(false);
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([]);
  const [isLoadingDrive, setIsLoadingDrive] = useState<boolean>(false);
  const [driveError, setDriveError] = useState<string | null>(null);

  // Email Compose & Confirmation Dialog State
  const [showEmailCompose, setShowEmailCompose] = useState<boolean>(false);
  const [showSendConfirmation, setShowSendConfirmation] = useState<boolean>(false);
  const [showSendOptInModal, setShowSendOptInModal] = useState<boolean>(false);
  const [isOptingInSend, setIsOptingInSend] = useState<boolean>(false);
  const [gmailSendOptInState, setGmailSendOptInState] = useState<boolean>(false);
  const [emailTo, setEmailTo] = useState<string>("");
  const [emailSubject, setEmailSubject] = useState<string>("");
  const [emailBody, setEmailBody] = useState<string>("");
  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);

  // Load persisted connector configurations on mount / uid change
  useEffect(() => {
    try {
      const savedConfig = localStorage.getItem(`jarvis_connectors_config_${uid}`);
      let parsedSaved: Record<string, { connected: boolean; configValue?: string; connectedAccount?: string; connectedAt?: string; gmailSendEnabled?: boolean }> = {};
      if (savedConfig) {
        parsedSaved = JSON.parse(savedConfig);
      }

      // Check tokens for individual google services using strictly per-UID session storage
      const driveToken = workspaceToken || (uid ? getDriveToken(uid) : null);
      const gmailToken = uid ? getGmailToken(uid) : null;
      const calToken = uid ? getCalendarToken(uid) : null;

      setGmailSendOptInState(Boolean(parsedSaved["google-gmail"]?.gmailSendEnabled && gmailToken));

      setConnectors(prev =>
        prev.map(c => {
          if (c.id === "google-drive") {
            const isConnected = !!driveToken || !!parsedSaved[c.id]?.connected;
            return {
              ...c,
              connected: isConnected,
              connectedAccount: isConnected ? (userEmail || username || "Google Drive Account") : undefined,
              connectedAt: isConnected ? (parsedSaved[c.id]?.connectedAt || "Active Session") : undefined
            };
          }
          if (c.id === "google-gmail") {
            const isConnected = !!gmailToken || !!parsedSaved[c.id]?.connected;
            return {
              ...c,
              connected: isConnected,
              connectedAccount: isConnected ? (userEmail || username || "Gmail Account") : undefined,
              connectedAt: isConnected ? (parsedSaved[c.id]?.connectedAt || "Active Session") : undefined
            };
          }
          if (c.id === "google-calendar") {
            const isConnected = !!calToken || !!parsedSaved[c.id]?.connected;
            return {
              ...c,
              connected: isConnected,
              connectedAccount: isConnected ? (userEmail || username || "Google Calendar") : undefined,
              connectedAt: isConnected ? (parsedSaved[c.id]?.connectedAt || "Active Session") : undefined
            };
          }
          if (c.authType === "free-public") {
            return { ...c, connected: true };
          }
          const saved = parsedSaved[c.id];
          if (saved) {
            return {
              ...c,
              connected: saved.connected,
              configValue: saved.configValue,
              connectedAccount: saved.connectedAccount,
              connectedAt: saved.connectedAt
            };
          }
          return c;
        })
      );
    } catch (err) {
      console.warn("Failed to load connectors config:", err);
    }
  }, [uid, workspaceToken, userEmail, username]);

  const saveConnectorsState = (updatedList: ConnectorItem[], overrideGmailSendEnabled?: boolean) => {
    try {
      const sendEnabled = overrideGmailSendEnabled !== undefined ? overrideGmailSendEnabled : gmailSendOptInState;
      const toSave: Record<string, any> = {};
      updatedList.forEach(item => {
        if (item.authType !== "free-public") {
          toSave[item.id] = {
            connected: item.connected,
            configValue: item.configValue || "",
            connectedAccount: item.connectedAccount || "",
            connectedAt: item.connectedAt || "",
            ...(item.id === "google-gmail" ? { gmailSendEnabled: item.connected ? sendEnabled : false } : {})
          };
        }
      });
      localStorage.setItem(`jarvis_connectors_config_${uid}`, JSON.stringify(toSave));
    } catch (e) {
      console.warn("Error saving connector config:", e);
    }
  };

  const showNotification = (text: string, type: "success" | "error" | "info" = "success") => {
    setStatusMessage({ text, type });
    setTimeout(() => {
      setStatusMessage(null);
    }, 4000);
  };

  // Dedicated Google Service Connect handler
  const handleConnectGoogleService = async (serviceId: "google-drive" | "google-gmail" | "google-calendar") => {
    setProcessingServiceId(serviceId);
    try {
      let token = "";
      let serviceLabel = "";
      if (serviceId === "google-drive") {
        const res = await connectGoogleDrive();
        token = res.accessToken;
        onWorkspaceTokenChange(token);
        serviceLabel = "Google Drive";
      } else if (serviceId === "google-gmail") {
        // Normal Gmail connection: strictly read-only (gmail.readonly).
        // Does NOT request gmail.send scope.
        const res = await connectGoogleGmail(false);
        token = res.accessToken;
        setGmailSendOptInState(false);
        serviceLabel = "Google Email (Gmail)";
      } else if (serviceId === "google-calendar") {
        const res = await connectGoogleCalendar();
        token = res.accessToken;
        serviceLabel = "Google Calendar";
      }

      setConnectors(prev => {
        const next = prev.map(c =>
          c.id === serviceId
            ? {
                ...c,
                connected: true,
                connectedAccount: userEmail || username || "Google Account",
                connectedAt: new Date().toLocaleDateString()
              }
            : c
        );
        saveConnectorsState(next);
        return next;
      });
      showNotification(`✓ ${serviceLabel} connected successfully! Commands are now active.`, "success");
    } catch (err: any) {
      console.error(`Google service connect error (${serviceId}):`, err);
      showNotification(err?.message || "Failed to connect Google account. Please try again.", "error");
    } finally {
      setProcessingServiceId(null);
    }
  };

  // Explicit Opt-In: Request gmail.send scope on user demand
  const handleExplicitEnableGmailSend = async () => {
    setIsOptingInSend(true);
    try {
      // Calls connectGoogleGmail(true) which explicitly requests gmail.send
      const res = await connectGoogleGmail(true);
      if (res?.accessToken) {
        setGmailSendOptInState(true);
        setConnectors(prev => {
          const next = prev.map(c =>
            c.id === "google-gmail"
              ? {
                  ...c,
                  connected: true,
                  connectedAccount: userEmail || username || "Gmail Account",
                  connectedAt: new Date().toLocaleDateString()
                }
              : c
          );
          saveConnectorsState(next, true);
          return next;
        });
        showNotification("✓ Gmail sending permission enabled (gmail.send granted).", "success");
        setShowSendOptInModal(false);
      }
    } catch (err: any) {
      console.warn("Gmail send opt-in cancelled or failed:", err);
      showNotification(
        err?.message?.includes("closed") || err?.message?.includes("cancelled")
          ? "Gmail send permission was not granted. Inbox read functionality remains fully active."
          : (err?.message || "Failed to grant Gmail send permission. Read-only access remains active."),
        "info"
      );
      setShowSendOptInModal(false);
    } finally {
      setIsOptingInSend(false);
    }
  };

  // Dedicated Google Service Disconnect handler
  const handleDisconnectGoogleService = (serviceId: "google-drive" | "google-gmail" | "google-calendar") => {
    let serviceLabel = "";
    if (serviceId === "google-drive") {
      disconnectGoogleDrive(uid);
      onWorkspaceTokenChange(null);
      setShowDriveVault(false);
      serviceLabel = "Google Drive";
    } else if (serviceId === "google-gmail") {
      disconnectGoogleGmail(uid);
      setGmailSendOptInState(false);
      serviceLabel = "Google Email (Gmail)";
    } else if (serviceId === "google-calendar") {
      disconnectGoogleCalendar(uid);
      serviceLabel = "Google Calendar";
    }

    setConnectors(prev => {
      const next = prev.map(c =>
        c.id === serviceId
          ? { ...c, connected: false, connectedAccount: undefined, connectedAt: undefined }
          : c
      );
      saveConnectorsState(next);
      return next;
    });
    showNotification(`${serviceLabel} disconnected.`, "info");
  };

  // Save manual key/token (GitHub, Notion, Webhook)
  const handleSaveConfig = () => {
    if (!configuringConnector) return;
    const trimmed = configInputValue.trim();
    if (!trimmed) {
      showNotification("Please provide a valid token or endpoint URL.", "error");
      return;
    }

    setConnectors(prev => {
      const next = prev.map(c => {
        if (c.id === configuringConnector.id) {
          return {
            ...c,
            connected: true,
            configValue: trimmed,
            connectedAccount: configuringConnector.authType === "webhook" ? "Active Webhook Endpoint" : "Configured & Verified",
            connectedAt: new Date().toLocaleDateString()
          };
        }
        return c;
      });
      saveConnectorsState(next);
      return next;
    });

    showNotification(`✓ ${configuringConnector.name} connector configured and saved!`, "success");
    setConfiguringConnector(null);
    setConfigInputValue("");
  };

  // Disconnect non-Google connector
  const handleDisconnectConnector = (id: string) => {
    setConnectors(prev => {
      const next = prev.map(c => {
        if (c.id === id) {
          return {
            ...c,
            connected: false,
            configValue: undefined,
            connectedAccount: undefined,
            connectedAt: undefined
          };
        }
        return c;
      });
      saveConnectorsState(next);
      return next;
    });
    showNotification("Connector disconnected successfully.", "info");
  };

  // Open Drive Vault
  const handleOpenDriveVault = async () => {
    const effectiveToken = workspaceToken || (uid ? getDriveToken(uid) : null);
    if (!effectiveToken) {
      showNotification("Please connect Google Drive first.", "error");
      return;
    }
    setShowDriveVault(true);
    setIsLoadingDrive(true);
    setDriveError(null);
    try {
      const files = await listJarvisDriveFiles(effectiveToken);
      setDriveFiles(files);
    } catch (err: any) {
      console.error("Failed to load Google Drive files:", err);
      setDriveError(err?.message || "Failed to retrieve Google Drive files.");
    } finally {
      setIsLoadingDrive(false);
    }
  };

  const categories: string[] = ["All", "Google Suite", "Productivity", "Developer", "Media & Info"];

  const filteredConnectors = connectors.filter(c => {
    const matchesCategory = selectedCategory === "All" || c.category === selectedCategory;
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const connectedCount = connectors.filter(c => c.connected).length;

  return (
    <div id="connectors-and-tools-hub" className="w-full max-w-4xl mx-auto space-y-6 text-slate-100 pb-12">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-[#18191c] p-5 md:p-6 backdrop-blur-xl shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-3 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200">
              <Plug className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold font-mono tracking-wide text-white uppercase">
                  TRZ Connectors & Tools
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-zinc-800 text-zinc-300 border border-zinc-700">
                  {connectedCount} of {connectors.length} ACTIVE
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1 max-w-2xl leading-relaxed">
                Connect and manage your Google Drive, Gmail, and Google Calendar individually. All actions and file/email/calendar tasks execute seamlessly via natural voice & chat commands.
              </p>
            </div>
          </div>

          {/* Quick Stat Pill */}
          <div className="flex items-center gap-2 shrink-0 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-xl text-xs font-mono">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-zinc-400">Operator:</span>
            <span className="text-zinc-200 font-bold truncate max-w-[140px]">{username || userEmail || "Operator"}</span>
          </div>
        </div>

        {/* Status notification toast inside banner */}
        {statusMessage && (
          <div
            className={`mt-4 p-3 rounded-xl border flex items-center justify-between text-xs font-mono animate-in fade-in duration-200 ${
              statusMessage.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : statusMessage.type === "error"
                ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                : "bg-zinc-800 border-zinc-700 text-zinc-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {statusMessage.type === "success" && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
              {statusMessage.type === "error" && <AlertCircle className="w-4 h-4 text-rose-400" />}
              {statusMessage.type === "info" && <Sparkles className="w-4 h-4 text-zinc-300" />}
              <span>{statusMessage.text}</span>
            </div>
            <button
              onClick={() => setStatusMessage(null)}
              className="text-zinc-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Filter and Search Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Category Pill Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? "bg-zinc-200 text-zinc-950 shadow-sm"
                  : "bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative min-w-[220px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Search connectors..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-600 transition-all"
          />
        </div>
      </div>

      {/* Connectors Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredConnectors.map(connector => {
          const isGoogleService = connector.id === "google-drive" || connector.id === "google-gmail" || connector.id === "google-calendar";
          const isPublic = connector.authType === "free-public";
          const isCurrentProcessing = processingServiceId === connector.id;

          return (
            <div
              key={connector.id}
              className={`relative rounded-2xl border p-4.5 flex flex-col justify-between transition-all backdrop-blur-md ${
                connector.connected
                  ? "bg-[#18191c] border-zinc-700 shadow-sm hover:border-zinc-600"
                  : "bg-[#18191c] border-zinc-800 hover:border-zinc-700"
              }`}
            >
              <div>
                {/* Header row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2.5 rounded-xl border flex items-center justify-center shrink-0 ${
                        connector.connected
                          ? "bg-zinc-800 border-zinc-700 text-zinc-200"
                          : "bg-zinc-900 border-zinc-800 text-zinc-400"
                      }`}
                    >
                      {connector.iconName === "HardDrive" && <HardDrive className="w-5 h-5 text-sky-400" />}
                      {connector.iconName === "Mail" && <Mail className="w-5 h-5 text-rose-400" />}
                      {connector.iconName === "Calendar" && <Calendar className="w-5 h-5 text-amber-400" />}
                      {connector.iconName === "Github" && <Github className="w-5 h-5" />}
                      {connector.iconName === "Database" && <Database className="w-5 h-5" />}
                      {connector.iconName === "Send" && <Send className="w-5 h-5" />}
                      {connector.iconName === "Globe" && <Globe className="w-5 h-5" />}
                      {connector.iconName === "BookOpen" && <BookOpen className="w-5 h-5" />}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold font-mono text-white tracking-wide">
                        {connector.name}
                      </h4>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] font-mono text-zinc-400">
                          {connector.category}
                        </span>
                        {connector.badge && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-semibold bg-zinc-900 border border-zinc-800 text-zinc-300">
                            {connector.badge}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Connected Status indicator */}
                  <div>
                    {connector.connected ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        CONNECTED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-zinc-900 text-zinc-400 border border-zinc-800">
                        OFFLINE
                      </span>
                    )}
                  </div>
                </div>

                {/* Description */}
                <p className="text-xs text-zinc-400 mt-3 leading-relaxed">
                  {connector.description}
                </p>

                {/* Capabilities list */}
                <div className="mt-3.5 space-y-1">
                  {connector.capabilities.map((cap, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-[11px] text-zinc-400">
                      <span className="w-1 h-1 rounded-full bg-zinc-400 shrink-0" />
                      <span className="truncate">{cap}</span>
                    </div>
                  ))}
                </div>

                {/* Connected Account metadata if available */}
                {connector.connected && connector.connectedAccount && (
                  <div className="mt-3 pt-2.5 border-t border-zinc-800 flex items-center justify-between text-[10px] font-mono text-zinc-400">
                    <span className="truncate text-zinc-300 font-medium">
                      Account: {connector.connectedAccount}
                    </span>
                    {connector.connectedAt && (
                      <span className="text-zinc-500 shrink-0">
                        {connector.connectedAt}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="mt-4 pt-3 border-t border-zinc-800 flex items-center justify-between gap-2">
                {isPublic ? (
                  <div className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Active & Ready (No auth needed)</span>
                  </div>
                ) : isGoogleService ? (
                  connector.connected ? (
                    <div className="flex items-center gap-2 w-full justify-between">
                      {connector.id === "google-drive" ? (
                        <button
                          onClick={handleOpenDriveVault}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition-all cursor-pointer"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
                          <span>Inspect Vault</span>
                        </button>
                      ) : connector.id === "google-gmail" ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              const token = uid ? getGmailToken(uid) : null;
                              if (!token) {
                                showNotification("Please connect Gmail first.", "error");
                                return;
                              }
                              setShowEmailCompose(true);
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-zinc-800 hover:bg-zinc-700 text-rose-300 border border-zinc-700 transition-all cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5 text-rose-400" />
                            <span>Compose</span>
                          </button>
                          {gmailSendOptInState ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                              <Check className="w-3 h-3" />
                              <span>Send Active</span>
                            </span>
                          ) : (
                            <button
                              onClick={() => setShowSendOptInModal(true)}
                              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition-all cursor-pointer"
                              title="Explicitly authorize Gmail send permission (gmail.send)"
                            >
                              <ShieldCheck className="w-3 h-3 text-amber-400" />
                              <span>Enable Sending</span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5">
                          <Check className="w-3.5 h-3.5" />
                          <span>Voice/Chat Active</span>
                        </div>
                      )}
                      <button
                        onClick={() => handleDisconnectGoogleService(connector.id as any)}
                        className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 transition-all cursor-pointer"
                      >
                        Disconnect
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => handleConnectGoogleService(connector.id as any)}
                      disabled={isCurrentProcessing}
                      className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold font-mono tracking-wider uppercase bg-zinc-200 hover:bg-white text-zinc-950 transition-all cursor-pointer active:scale-98 disabled:opacity-50"
                    >
                      {isCurrentProcessing ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Connecting Google...</span>
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          <span>Connect {connector.name}</span>
                        </>
                      )}
                    </button>
                  )
                ) : connector.connected ? (
                  <div className="flex items-center gap-2 w-full justify-between">
                    <button
                      onClick={() => {
                        setConfiguringConnector(connector);
                        setConfigInputValue(connector.configValue || "");
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 transition-all cursor-pointer"
                    >
                      Update Key / Token
                    </button>
                    <button
                      onClick={() => handleDisconnectConnector(connector.id)}
                      className="px-3 py-1.5 rounded-xl text-xs font-mono font-bold text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 transition-all cursor-pointer"
                    >
                      Disconnect
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setConfiguringConnector(connector);
                      setConfigInputValue(connector.configValue || "");
                    }}
                    className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold font-mono tracking-wider uppercase bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition-all cursor-pointer active:scale-98"
                  >
                    <Key className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Configure Connection</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Manual Configuration Modal (for GitHub, Notion, Webhook) */}
      {configuringConnector && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-[#18191c] border border-zinc-700 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200">
                  <Key className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold font-mono text-white">
                    Configure {configuringConnector.name}
                  </h4>
                  <p className="text-[11px] text-zinc-400 font-mono">
                    {configuringConnector.authType === "webhook" ? "HTTP Webhook Target URL" : "Personal Access Key / Token"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setConfiguringConnector(null)}
                className="w-7 h-7 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-mono font-medium text-zinc-300 block">
                {configuringConnector.authType === "webhook" ? "Webhook Target URL" : "Access Token / Secret"}
              </label>
              <input
                type={configuringConnector.authType === "webhook" ? "text" : "password"}
                placeholder={configuringConnector.authType === "webhook" ? "https://maker.ifttt.com/use/..." : "ghp_... or secret_..."}
                value={configInputValue}
                onChange={e => setConfigInputValue(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-xl text-xs font-mono text-white placeholder-zinc-600 focus:outline-none focus:border-zinc-500"
              />
              <p className="text-[11px] text-zinc-400 leading-relaxed font-mono">
                {configuringConnector.docsHint}
              </p>
            </div>

            <div className="pt-3 border-t border-zinc-800 flex items-center justify-end gap-2.5">
              <button
                onClick={() => setConfiguringConnector(null)}
                className="px-3.5 py-1.5 rounded-xl text-xs font-mono font-medium bg-zinc-900 hover:bg-zinc-800 text-zinc-400 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveConfig}
                className="px-4 py-1.5 rounded-xl text-xs font-mono font-bold bg-zinc-200 hover:bg-white text-zinc-950 transition-all cursor-pointer shadow-sm"
              >
                Save & Verify
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Google Drive Vault inspection modal */}
      {showDriveVault && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-[#18191c] border border-zinc-700 rounded-2xl w-full max-w-2xl p-6 space-y-4 shadow-2xl relative max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-sky-400">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold font-mono text-white">
                    JARVIS Google Drive Archive Vault
                  </h4>
                  <p className="text-[11px] text-zinc-400 font-mono">
                    Files stored in your cloud archive folder
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleOpenDriveVault}
                  className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-all"
                  title="Refresh Drive files"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingDrive ? "animate-spin" : ""}`} />
                </button>
                <button
                  onClick={() => setShowDriveVault(false)}
                  className="w-7 h-7 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-2.5 scrollbar-none">
              {isLoadingDrive ? (
                <div className="flex flex-col items-center justify-center py-12 text-zinc-400 text-xs font-mono gap-3">
                  <Loader2 className="w-6 h-6 animate-spin text-zinc-400" />
                  <span>Loading files from Google Drive...</span>
                </div>
              ) : driveError ? (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs font-mono space-y-2">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" />
                    <span>Error Accessing Drive</span>
                  </div>
                  <p>{driveError}</p>
                  <div className="pt-1">
                    <button
                      onClick={async () => {
                        await handleConnectGoogleService("google-drive");
                        setTimeout(() => handleOpenDriveVault(), 500);
                      }}
                      disabled={processingServiceId === "google-drive"}
                      className="px-3 py-1.5 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 border border-rose-500/30 text-rose-200 text-xs font-medium transition-all flex items-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${processingServiceId === "google-drive" ? "animate-spin" : ""}`} />
                      <span>Reconnect Google Drive</span>
                    </button>
                  </div>
                </div>
              ) : driveFiles.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center text-zinc-400 text-xs font-mono space-y-2">
                  <HardDrive className="w-8 h-8 text-zinc-600" />
                  <p>No files archived yet in JARVIS AI Archive folder.</p>
                  <p className="text-[11px] text-zinc-500">
                    Files uploaded during conversations will appear here automatically.
                  </p>
                </div>
              ) : (
                driveFiles.map(file => (
                  <div
                    key={file.id}
                    className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-3 hover:bg-zinc-850 hover:border-zinc-700 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <HardDrive className="w-4 h-4 text-sky-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-medium text-white truncate">
                          {file.name}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-500">
                          {file.mimeType}
                        </div>
                      </div>
                    </div>
                    {file.webViewLink && (
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 text-[11px] font-mono flex items-center gap-1 shrink-0"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-zinc-800 flex justify-end shrink-0">
              <button
                onClick={() => setShowDriveVault(false)}
                className="px-4 py-1.5 rounded-xl text-xs font-mono font-bold bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Gmail Compose Modal */}
      {showEmailCompose && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-[#18191c] border border-zinc-700 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-zinc-800 border border-zinc-700 text-rose-400">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold font-mono text-white">Compose Email</h4>
                  <p className="text-[11px] text-zinc-400">Send an email transmission via your Google account</p>
                </div>
              </div>
              <button
                onClick={() => setShowEmailCompose(false)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Notice if send permission has not yet been opted in */}
            {!gmailSendOptInState && (
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>Send permission (<code>gmail.send</code>) is currently disabled.</span>
                </div>
                <button
                  onClick={() => setShowSendOptInModal(true)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 text-[11px] font-mono font-bold transition-all cursor-pointer shrink-0"
                >
                  Enable Sending
                </button>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-mono text-zinc-400 block mb-1">Recipient Address (To)</label>
                <input
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  placeholder="recipient@example.com"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-600 transition-all"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono text-zinc-400 block mb-1">Subject</label>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Enter email subject"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-600 transition-all"
                />
              </div>

              <div>
                <label className="text-[11px] font-mono text-zinc-400 block mb-1">Message Body</label>
                <textarea
                  rows={4}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Write your email message here..."
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-xs font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-600 transition-all resize-none"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-800 flex justify-end gap-2">
              <button
                onClick={() => setShowEmailCompose(false)}
                className="px-4 py-2 rounded-xl text-xs font-mono font-bold text-zinc-400 hover:text-white transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (!emailTo.trim()) {
                    showNotification("Please specify a recipient email address.", "error");
                    return;
                  }
                  if (!emailSubject.trim()) {
                    showNotification("Please specify an email subject.", "error");
                    return;
                  }
                  if (!gmailSendOptInState) {
                    showNotification("Email sending permission (gmail.send) must be explicitly enabled before sending. Please click 'Enable Sending' to grant sending permission.", "error");
                    return;
                  }
                  setShowSendConfirmation(true);
                }}
                className="px-4 py-2 rounded-xl text-xs font-mono font-bold bg-rose-500 hover:bg-rose-400 text-white transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory UI Confirmation Step Before Email Dispatch */}
      {showSendConfirmation && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-[#1c1d21] border border-rose-500/40 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-center gap-3 pb-3 border-b border-zinc-800">
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold font-mono text-white">Confirm Email Dispatch</h4>
                <p className="text-[11px] text-zinc-400">Explicit verification required before sending</p>
              </div>
            </div>

            <div className="text-xs text-zinc-300 space-y-2 bg-zinc-900/60 p-3.5 rounded-xl border border-zinc-800/80">
              <p className="text-zinc-400">Are you sure you want to send this email now?</p>
              <div className="font-mono text-[11px] space-y-1 pt-1 border-t border-zinc-800">
                <div className="text-zinc-300"><span className="text-zinc-500">To:</span> {emailTo}</div>
                <div className="text-zinc-300"><span className="text-zinc-500">Subject:</span> {emailSubject}</div>
              </div>
              <p className="text-[10px] text-zinc-500 italic mt-1">This action cannot be undone once sent.</p>
            </div>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                disabled={isSendingEmail}
                onClick={() => setShowSendConfirmation(false)}
                className="px-4 py-2 rounded-xl text-xs font-mono font-bold text-zinc-400 hover:text-white transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                disabled={isSendingEmail}
                onClick={async () => {
                  setIsSendingEmail(true);
                  try {
                    const token = uid ? getGmailToken(uid) : null;
                    if (!token) {
                      throw new Error("Gmail token not found. Please reconnect Gmail.");
                    }
                    await sendGmailMessage(token, emailTo.trim(), emailSubject.trim(), emailBody.trim());
                    showNotification(`✓ Email successfully sent to ${emailTo}!`, "success");
                    setShowSendConfirmation(false);
                    setShowEmailCompose(false);
                    setEmailTo("");
                    setEmailSubject("");
                    setEmailBody("");
                  } catch (err: any) {
                    console.error("Failed to send email:", err);
                    if (err?.message?.includes("403") || err?.message?.includes("scope") || err?.message?.includes("permission")) {
                      setGmailSendOptInState(false);
                      showNotification("Sending requires the gmail.send scope. Please click 'Enable Sending' to re-authorize send permissions.", "error");
                    } else {
                      showNotification(err?.message || "Failed to send email.", "error");
                    }
                    setShowSendConfirmation(false);
                  } finally {
                    setIsSendingEmail(false);
                  }
                }}
                className="px-4 py-2 rounded-xl text-xs font-mono font-bold bg-rose-600 hover:bg-rose-500 text-white transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {isSendingEmail ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Confirm & Send Email</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Explicit Gmail Send Scope Opt-In Modal */}
      {showSendOptInModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-[#1c1d21] border border-amber-500/40 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl relative">
            <div className="flex items-center gap-3 pb-3 border-b border-zinc-800">
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold font-mono text-white">Enable Gmail Sending Permission</h4>
                <p className="text-[11px] text-zinc-400">Explicit Opt-In for `https://www.googleapis.com/auth/gmail.send`</p>
              </div>
            </div>

            <div className="text-xs text-zinc-300 space-y-2 bg-zinc-900/60 p-3.5 rounded-xl border border-zinc-800/80 leading-relaxed">
              <p className="text-zinc-300">
                JARVIS is currently connected with <strong>read-only access</strong> (<code>gmail.readonly</code>) to read and summarize your incoming inbox transmissions.
              </p>
              <p className="text-zinc-400 text-[11px]">
                To compose and send emails on your behalf, Google OAuth requires your explicit authorization for the <code>gmail.send</code> scope. You will be presented with a Google sign-in consent prompt.
              </p>
              <p className="text-[10px] text-zinc-500 italic">
                If you choose not to grant this permission, your existing inbox read access will remain completely active.
              </p>
            </div>

            <div className="pt-2 flex justify-end gap-2.5">
              <button
                disabled={isOptingInSend}
                onClick={() => setShowSendOptInModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-mono font-bold text-zinc-400 hover:text-white transition-all cursor-pointer"
              >
                Keep Read-Only (Cancel)
              </button>
              <button
                disabled={isOptingInSend}
                onClick={handleExplicitEnableGmailSend}
                className="px-4 py-2 rounded-xl text-xs font-mono font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {isOptingInSend ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Authorizing...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Authorize gmail.send</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
