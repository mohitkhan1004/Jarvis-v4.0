import React, { useState } from "react";
import { motion } from "motion/react";
import { ShieldAlert, Clock, Mail, Send, LogOut, CheckCircle2 } from "lucide-react";
import { submitAccessRequest } from "../../firebase";

interface AccessPendingScreenProps {
  userEmail: string;
  userName: string;
  onLogout: () => void;
  showToast: (msg: string) => void;
}

export const AccessPendingScreen: React.FC<AccessPendingScreenProps> = ({
  userEmail,
  userName,
  onLogout,
  showToast
}) => {
  const [requestNote, setRequestNote] = useState("");
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userEmail) return;

    setIsSubmitting(true);
    try {
      const res = await submitAccessRequest(
        userEmail,
        userName || userEmail,
        requestNote.trim() || "Requested access via pending screen"
      );

      if (res.success) {
        setHasSubmitted(true);
        showToast("✓ Access request transmitted to operator");
      } else {
        showToast(`✕ ${res.message}`);
      }
    } catch (err: any) {
      showToast(`✕ Failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050814] select-none overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
        className="w-full max-w-md p-6 rounded-3xl border border-white/10 bg-white/[0.02] backdrop-blur-xl space-y-5 text-center shadow-2xl"
      >
        {/* Shield Icon Header */}
        <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
          <ShieldAlert size={28} />
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <h2 className="text-base sm:text-lg font-black tracking-widest text-white uppercase font-mono">
            ACCESS RESTRICTED
          </h2>
          <p className="text-xs font-mono text-cyan-400">
            Awaiting Master Operator Approval
          </p>
        </div>

        {/* User Identity Chip */}
        <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between text-left">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 shrink-0">
              <Mail size={15} />
            </div>
            <div className="truncate">
              <p className="text-xs font-bold text-white truncate font-mono">{userName || "User"}</p>
              <p className="text-[11px] text-slate-400 truncate font-mono">{userEmail}</p>
            </div>
          </div>
          <span className="text-[9.5px] px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20 font-mono shrink-0">
            Unauthorized
          </span>
        </div>

        {/* Message description */}
        <p className="text-xs text-slate-400 leading-relaxed">
          JARVIS is a restricted private intelligence node. Only whitelisted Google accounts authorized by the operator can access features, chat logs, and voice synthesis.
        </p>

        {/* Request Form or Submitted confirmation */}
        {!hasSubmitted ? (
          <form onSubmit={handleSubmit} className="space-y-3 text-left">
            <div>
              <label className="text-[11px] font-mono text-slate-400 block mb-1">
                Optional note for the operator:
              </label>
              <textarea
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                placeholder="State your reason or identity (e.g. 'Hey Mohit, it's [Your Name]')..."
                rows={2}
                className="w-full bg-white/5 border border-white/10 focus:border-cyan-500/50 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 outline-none resize-none transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs tracking-wider uppercase transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>Transmitting...</span>
              ) : (
                <>
                  <Send size={13} />
                  <span>Request Access from Operator</span>
                </>
              )}
            </button>
          </form>
        ) : (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-1.5 text-center">
            <div className="flex items-center justify-center gap-1.5 text-emerald-400 text-xs font-bold font-mono">
              <CheckCircle2 size={16} />
              <span>REQUEST PENDING</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Your request has been logged. Once approved by the operator in their admin console, this app will unlock automatically upon reload.
            </p>
          </div>
        )}

        {/* Logout action */}
        <div className="pt-2 border-t border-white/10 flex items-center justify-between">
          <span className="text-[10px] font-mono text-slate-500 flex items-center gap-1">
            <Clock size={11} /> Auto-checked on reload
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl hover:bg-white/5 text-slate-400 hover:text-white text-xs font-mono transition-colors cursor-pointer"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
