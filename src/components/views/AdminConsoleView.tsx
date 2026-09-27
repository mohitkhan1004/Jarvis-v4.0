import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ShieldCheck,
  Users,
  UserCheck,
  UserX,
  UserPlus,
  Trash2,
  Clock,
  Search,
  CheckCircle2,
  RefreshCw,
  Mail,
  Calendar,
  ArrowLeft,
  X,
  Sparkles,
  Shield,
  Check,
  AlertCircle
} from "lucide-react";
import { collection, query, orderBy, onSnapshot } from "firebase/firestore";
import { db, approveUserAccess, revokeUserAccess, deleteUserAccess, rejectAccessRequest, ADMIN_EMAIL } from "../../firebase";
import { AuthorizedUser, AccessRequest } from "../../types";

interface AdminConsoleViewProps {
  onBack: () => void;
  showToast: (msg: string) => void;
}

export const AdminConsoleView: React.FC<AdminConsoleViewProps> = ({
  onBack,
  showToast
}) => {
  const [activeTab, setActiveTab] = useState<"pending" | "authorized" | "manual_add">("pending");
  const [requests, setRequests] = useState<AccessRequest[]>([]);
  const [authorizedUsers, setAuthorizedUsers] = useState<AuthorizedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Manual Add Form states
  const [manualEmail, setManualEmail] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualNotes, setManualNotes] = useState("");
  const [isSubmittingManual, setIsSubmittingManual] = useState(false);

  // Subscribe to real-time access requests & authorized users
  useEffect(() => {
    setLoading(true);

    // 1. Listen to Access Requests
    const reqQuery = query(collection(db, "access_requests"), orderBy("requestedAt", "desc"));
    const unsubRequests = onSnapshot(reqQuery, (snapshot) => {
      const list: AccessRequest[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...(docSnap.data() as any) });
      });
      setRequests(list);
    }, (err) => {
      console.warn("Access requests listener warning:", err);
    });

    // 2. Listen to Authorized Users
    const authQuery = query(collection(db, "authorized_users"), orderBy("createdAt", "desc"));
    const unsubAuth = onSnapshot(authQuery, (snapshot) => {
      const list: AuthorizedUser[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...(docSnap.data() as any) });
      });
      setAuthorizedUsers(list);
      setLoading(false);
    }, (err) => {
      console.warn("Authorized users listener warning:", err);
      setLoading(false);
    });

    return () => {
      unsubRequests();
      unsubAuth();
    };
  }, []);

  const pendingRequests = requests.filter(r => r.status === "pending");

  const handleApprove = async (req: AccessRequest) => {
    setActionLoadingId(req.id || req.email);
    try {
      const success = await approveUserAccess(req.email, req.name, req.note);
      if (success) {
        showToast(`✓ Access approved for ${req.email}`);
      } else {
        showToast("✕ Failed to approve access");
      }
    } catch (e: any) {
      showToast(`✕ Error: ${e.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (req: AccessRequest) => {
    setActionLoadingId(req.id || req.email);
    try {
      const success = await rejectAccessRequest(req.email);
      if (success) {
        showToast(`✓ Access request rejected for ${req.email}`);
      } else {
        showToast("✕ Failed to reject request");
      }
    } catch (e: any) {
      showToast(`✕ Error: ${e.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRevoke = async (user: AuthorizedUser) => {
    setActionLoadingId(user.id || user.email);
    try {
      const success = await revokeUserAccess(user.email);
      if (success) {
        showToast(`✓ Access revoked for ${user.email}`);
      } else {
        showToast("✕ Failed to revoke access");
      }
    } catch (e: any) {
      showToast(`✕ Error: ${e.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReactivate = async (user: AuthorizedUser) => {
    setActionLoadingId(user.id || user.email);
    try {
      const success = await approveUserAccess(user.email, user.name, "Re-activated by operator");
      if (success) {
        showToast(`✓ Access re-activated for ${user.email}`);
      } else {
        showToast("✕ Failed to re-activate access");
      }
    } catch (e: any) {
      showToast(`✕ Error: ${e.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteUser = async (user: AuthorizedUser) => {
    if (!window.confirm(`Permanently remove ${user.email} from the whitelist?`)) return;
    setActionLoadingId(user.id || user.email);
    try {
      const success = await deleteUserAccess(user.email);
      if (success) {
        showToast(`✓ Removed ${user.email}`);
      } else {
        showToast("✕ Failed to delete user");
      }
    } catch (e: any) {
      showToast(`✕ Error: ${e.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleManualAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualEmail.trim().toLowerCase();
    if (!clean) return;

    setIsSubmittingManual(true);
    try {
      const success = await approveUserAccess(
        clean,
        manualName.trim() || clean.split("@")[0],
        manualNotes.trim() || "Manually pre-authorized by operator"
      );
      if (success) {
        showToast(`✓ ${clean} has been whitelisted!`);
        setManualEmail("");
        setManualName("");
        setManualNotes("");
        setActiveTab("authorized");
      } else {
        showToast("✕ Failed to authorize user");
      }
    } catch (err: any) {
      showToast(`✕ Error: ${err.message}`);
    } finally {
      setIsSubmittingManual(false);
    }
  };

  const filteredAuthorized = authorizedUsers.filter(u => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      (u.name && u.name.toLowerCase().includes(q)) ||
      (u.notes && u.notes.toLowerCase().includes(q))
    );
  });

  return (
    <div className="flex-1 flex flex-col h-full bg-[#050814] text-slate-100 select-none overflow-hidden rounded-2xl sm:rounded-3xl border border-white/10 shadow-2xl">
      {/* ── TOP APP BAR (Mobile Optimized) ── */}
      <div className="px-3.5 sm:px-5 py-3 border-b border-white/10 bg-slate-950/80 backdrop-blur-md flex flex-col gap-2.5 shrink-0">
        {/* Main Title Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-700 transition-all cursor-pointer flex items-center justify-center shrink-0 active:scale-95"
              title="Return to Settings"
            >
              <ArrowLeft size={16} />
            </button>
            
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center shrink-0">
              <ShieldCheck size={18} />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-xs sm:text-sm font-black tracking-wider uppercase text-white font-mono truncate">
                  Admin Console
                </h2>
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700 font-mono uppercase font-bold tracking-tight">
                  Master
                </span>
              </div>
              <p className="text-[10px] font-mono text-zinc-400 truncate max-w-[200px] sm:max-w-xs">
                {ADMIN_EMAIL}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1 text-[9px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded-lg border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="hidden sm:inline">LIVE</span>
            </div>
          </div>
        </div>

        {/* ── MOBILE FULL-WIDTH SEGMENTED TABS ── */}
        <div className="grid grid-cols-3 gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
          <button
            type="button"
            onClick={() => setActiveTab("pending")}
            className={`py-2 px-1 sm:px-3 rounded-lg text-[10.5px] sm:text-xs font-mono font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 min-h-[36px] ${
              activeTab === "pending"
                ? "bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-700 font-black"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
            }`}
          >
            <Clock size={13} className={activeTab === "pending" ? "text-amber-300" : "text-amber-400"} />
            <span className="truncate">Requests</span>
            {pendingRequests.length > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-bold ${
                activeTab === "pending"
                  ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                  : "bg-amber-500 text-zinc-950"
              }`}>
                {pendingRequests.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("authorized")}
            className={`py-2 px-1 sm:px-3 rounded-lg text-[10.5px] sm:text-xs font-mono font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 min-h-[36px] ${
              activeTab === "authorized"
                ? "bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-700 font-black"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
            }`}
          >
            <Users size={13} className={activeTab === "authorized" ? "text-emerald-300" : "text-emerald-400"} />
            <span className="truncate">Whitelist</span>
            <span className={`text-[9px] ${activeTab === "authorized" ? "text-zinc-300" : "text-zinc-500"}`}>
              ({authorizedUsers.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("manual_add")}
            className={`py-2 px-1 sm:px-3 rounded-lg text-[10.5px] sm:text-xs font-mono font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95 min-h-[36px] ${
              activeTab === "manual_add"
                ? "bg-zinc-800 text-zinc-100 shadow-sm border border-zinc-700 font-black"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
            }`}
          >
            <UserPlus size={13} className={activeTab === "manual_add" ? "text-zinc-200" : "text-zinc-400"} />
            <span className="truncate">Add User</span>
          </button>
        </div>
      </div>

      {/* ── SCROLLABLE MAIN BODY ── */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 scrollbar-thin scrollbar-thumb-zinc-800 pb-8">
        
        {/* TAB 1: PENDING ACCESS REQUESTS */}
        {activeTab === "pending" && (
          <div className="max-w-2xl mx-auto space-y-3.5 animate-in fade-in duration-200">
            {/* Header info bar */}
            <div className="flex items-center justify-between bg-zinc-900 border border-zinc-800 p-3 rounded-xl">
              <div>
                <h3 className="text-xs font-bold font-mono tracking-wider uppercase text-amber-400 flex items-center gap-1.5">
                  <Clock size={14} />
                  Pending Approvals ({pendingRequests.length})
                </h3>
                <p className="text-[10.5px] text-zinc-400 mt-0.5">
                  New users waiting for your explicit authorization to access JARVIS OS.
                </p>
              </div>
            </div>

            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center text-zinc-400 space-y-3">
                <RefreshCw size={24} className="animate-spin text-zinc-400" />
                <span className="text-xs font-mono">Syncing pending requests...</span>
              </div>
            ) : pendingRequests.length === 0 ? (
              <div className="p-8 sm:p-12 rounded-2xl border border-zinc-800 bg-[#18191c] text-center space-y-3 shadow-inner">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto text-emerald-400">
                  <CheckCircle2 size={24} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-mono font-bold text-white uppercase tracking-wide">
                    All Access Requests Processed
                  </h4>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                    There are no users waiting in the queue. When someone signs in with an unauthorized Google account, their request will appear here in real-time.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <AnimatePresence>
                  {pendingRequests.map((req) => {
                    const isProcessing = actionLoadingId === (req.id || req.email);
                    const initial = (req.name || req.email || "U").charAt(0).toUpperCase();

                    return (
                      <motion.div
                        key={req.id || req.email}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="p-3.5 sm:p-4 rounded-2xl border border-zinc-800 bg-[#18191c] space-y-3 shadow-md"
                      >
                        {/* User Header Info */}
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30 text-amber-300 font-mono font-black text-sm flex items-center justify-center shrink-0">
                            {initial}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs sm:text-sm font-bold text-white font-mono truncate">
                                {req.name || "Unknown User"}
                              </span>
                              <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono">
                                Awaiting Approval
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 text-xs text-zinc-300 mt-1">
                              <Mail size={12} className="text-zinc-400 shrink-0" />
                              <span className="font-mono truncate">{req.email}</span>
                            </div>

                            {req.note && (
                              <div className="mt-2 text-[11px] text-zinc-300 italic bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-800">
                                "{req.note}"
                              </div>
                            )}

                            <div className="mt-1.5 text-[10px] text-zinc-500 font-mono flex items-center gap-1">
                              <Calendar size={10} />
                              <span>{new Date(req.requestedAt).toLocaleString()}</span>
                            </div>
                          </div>
                        </div>

                        {/* Full Width Action Buttons for Thumb Reach on Mobile */}
                        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-zinc-800">
                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => handleApprove(req)}
                            className="w-full py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-zinc-950 font-black text-xs font-mono tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md disabled:opacity-50"
                          >
                            <UserCheck size={15} />
                            <span>{isProcessing ? "Processing..." : "Approve"}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isProcessing}
                            onClick={() => handleReject(req)}
                            className="w-full py-2.5 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 active:bg-rose-500/30 text-rose-300 border border-rose-500/30 font-bold text-xs font-mono tracking-wide transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                          >
                            <UserX size={15} />
                            <span>Reject</span>
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ACTIVE & REVOKED WHITELIST */}
        {activeTab === "authorized" && (
          <div className="max-w-2xl mx-auto space-y-3.5 animate-in fade-in duration-200">
            {/* Search Box */}
            <div className="relative">
              <Search size={14} className="absolute left-3.5 top-3 text-zinc-400" />
              <input
                type="text"
                placeholder="Search by name, email or note..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-8 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-white placeholder-zinc-500 outline-none focus:border-zinc-600 transition-colors font-mono"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-2.5 text-zinc-400 hover:text-white"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center text-zinc-400 space-y-3">
                <RefreshCw size={24} className="animate-spin text-zinc-400" />
                <span className="text-xs font-mono">Loading whitelist registry...</span>
              </div>
            ) : filteredAuthorized.length === 0 ? (
              <div className="p-8 rounded-2xl border border-zinc-800 bg-[#18191c] text-center space-y-2">
                <p className="text-xs font-mono font-bold text-zinc-300">
                  {searchTerm ? "No users matching search criteria." : "Whitelist is currently empty."}
                </p>
                <p className="text-[11px] text-zinc-500">
                  {searchTerm ? "Try searching for a different keyword." : "Use 'Add User' tab to pre-authorize accounts."}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredAuthorized.map((user) => {
                  const isActive = user.status === "active";
                  const isMaster = user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
                  const isProcessing = actionLoadingId === (user.id || user.email);
                  const initial = (user.name || user.email || "U").charAt(0).toUpperCase();

                  return (
                    <div
                      key={user.id || user.email}
                      className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
                        isMaster
                          ? "border-zinc-700 bg-[#18191c]"
                          : isActive
                          ? "border-zinc-800 bg-[#18191c] hover:border-zinc-700"
                          : "border-rose-500/20 bg-rose-500/[0.02]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl font-mono font-black text-sm flex items-center justify-center shrink-0 border ${
                            isMaster
                              ? "bg-zinc-800 border-zinc-700 text-zinc-200"
                              : isActive
                              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                              : "bg-rose-500/15 border-rose-500/30 text-rose-300"
                          }`}>
                            {initial}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs sm:text-sm font-bold text-white font-mono truncate">
                                {user.name || user.email}
                              </span>
                              {isMaster ? (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-zinc-800 text-zinc-200 border border-zinc-700 font-mono font-bold">
                                  Master Admin
                                </span>
                              ) : isActive ? (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono font-bold">
                                  Authorized
                                </span>
                              ) : (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 font-mono font-bold">
                                  Revoked
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 text-xs text-zinc-300 mt-1">
                              <Mail size={12} className="text-zinc-400 shrink-0" />
                              <span className="font-mono text-[11px] truncate text-zinc-300">{user.email}</span>
                            </div>

                            {user.notes && (
                              <p className="text-[10px] text-zinc-400 font-mono mt-1 truncate">
                                Note: {user.notes}
                              </p>
                            )}

                            <p className="text-[9.5px] text-zinc-500 font-mono mt-1">
                              Added: {user.approvedAt ? new Date(user.approvedAt).toLocaleDateString() : "Pre-configured"}
                            </p>
                          </div>
                        </div>

                        {/* Action buttons on the right / mobile row */}
                        {!isMaster && (
                          <div className="flex items-center gap-1.5 shrink-0 self-center">
                            {isActive ? (
                              <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => handleRevoke(user)}
                                className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 active:bg-amber-500/30 text-amber-300 border border-amber-500/30 font-bold text-[11px] font-mono tracking-tight transition-all cursor-pointer flex items-center gap-1 disabled:opacity-50"
                                title="Revoke access"
                              >
                                <UserX size={13} />
                                <span className="hidden sm:inline">Revoke</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isProcessing}
                                onClick={() => handleReactivate(user)}
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 active:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 font-bold text-[11px] font-mono tracking-tight transition-all cursor-pointer flex items-center gap-1 disabled:opacity-50"
                                title="Restore access"
                              >
                                <UserCheck size={13} />
                                <span className="hidden sm:inline">Restore</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isProcessing}
                              onClick={() => handleDeleteUser(user)}
                              className="w-8 h-8 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 active:bg-rose-500/30 text-rose-400 border border-rose-500/20 transition-all cursor-pointer flex items-center justify-center disabled:opacity-50"
                              title="Delete from whitelist"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PRE-APPROVE MANUAL EMAIL */}
        {activeTab === "manual_add" && (
          <div className="max-w-xl mx-auto space-y-4 animate-in fade-in duration-200">
            <div className="bg-zinc-900 border border-zinc-800 p-3.5 rounded-2xl flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-zinc-800 text-zinc-300 flex items-center justify-center shrink-0 mt-0.5 border border-zinc-700">
                <Sparkles size={16} />
              </div>
              <div className="space-y-0.5">
                <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-zinc-200">
                  Instant Pre-Authorization
                </h3>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Add a friend or colleague's Gmail address beforehand. When they sign in with Google, they will get immediate, seamless access without waiting.
                </p>
              </div>
            </div>

            <form onSubmit={handleManualAddSubmit} className="p-4 sm:p-5 rounded-2xl border border-zinc-800 bg-[#18191c] space-y-3.5 shadow-xl">
              <div className="space-y-1">
                <label className="text-[11px] font-mono text-zinc-300 font-bold block uppercase tracking-wider">
                  Google Email Address *
                </label>
                <div className="relative flex items-center">
                  <Mail size={14} className="absolute left-3.5 text-zinc-500" />
                  <input
                    type="email"
                    required
                    placeholder="e.g. friend@gmail.com"
                    value={manualEmail}
                    onChange={(e) => setManualEmail(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 focus:border-zinc-600 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white placeholder-zinc-500 outline-none font-mono transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono text-zinc-300 font-bold block uppercase tracking-wider">
                  User Name (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. John Doe"
                  value={manualName}
                  onChange={(e) => setManualName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 focus:border-zinc-600 rounded-xl px-3 py-2.5 text-xs text-white placeholder-zinc-500 outline-none transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-mono text-zinc-300 font-bold block uppercase tracking-wider">
                  Note / Tag (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Colleague / Developer"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 focus:border-zinc-600 rounded-xl px-3 py-2.5 text-xs text-white placeholder-zinc-500 outline-none transition-colors"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={!manualEmail.trim() || isSubmittingManual}
                  className="w-full py-3 rounded-xl bg-zinc-200 hover:bg-white active:bg-zinc-300 text-zinc-950 font-black text-xs font-mono uppercase tracking-wider transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg active:scale-98"
                >
                  <UserPlus size={16} />
                  <span>{isSubmittingManual ? "Authorizing User..." : "Pre-Authorize & Whitelist"}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
