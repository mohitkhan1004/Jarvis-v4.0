import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CalendarClock, X, Plus, Trash2, CheckCircle2, Clock, Sparkles } from "lucide-react";
import { ScheduledTask } from "../../types";

interface ScheduledTasksModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: ScheduledTask[];
  onAddTask: (task: Omit<ScheduledTask, "id" | "createdAt" | "status">) => void;
  onDeleteTask: (id: string) => void;
  onToggleTaskStatus: (id: string) => void;
  onClearExpiredTasks: () => void;
}

export const ScheduledTasksModal: React.FC<ScheduledTasksModalProps> = ({
  isOpen,
  onClose,
  tasks,
  onAddTask,
  onDeleteTask,
  onToggleTaskStatus,
  onClearExpiredTasks,
}) => {
  const [newTitle, setNewTitle] = useState("");
  const [newTime, setNewTime] = useState("");
  const [expiryHours, setExpiryHours] = useState(24);
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [now, setNow] = useState(Date.now());

  // Update countdown clock every 30 seconds
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const targetTimeStr = newTime.trim() || "Upcoming";
    const dueTime = Date.now() + expiryHours * 3600 * 1000;
    const expiresAtTime = dueTime + 2 * 3600 * 1000; // Extra 2 hours grace before auto-purge

    onAddTask({
      title: newTitle.trim(),
      targetTime: targetTimeStr,
      dueTimestamp: dueTime,
      expiresAt: expiresAtTime,
    });

    setNewTitle("");
    setNewTime("");
    setIsAddFormOpen(false);
  };

  const formatRemainingTime = (expiresAt: number) => {
    const diffMs = expiresAt - now;
    if (diffMs <= 0) return "Expired (Purging)";
    const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    if (diffHrs > 24) {
      const days = Math.floor(diffHrs / 24);
      return `${days}d ${diffHrs % 24}h remaining`;
    }
    if (diffHrs > 0) return `${diffHrs}h ${diffMins}m remaining`;
    return `${diffMins}m remaining`;
  };

  const activeTasks = tasks.filter((t) => t.status !== "expired");

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 15 }}
            transition={{ duration: 0.2 }}
            className="relative w-full max-w-lg bg-[#040816]/95 border border-white/15 rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden safe-area-pb"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between shrink-0 bg-white/[0.02]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 text-cyan-400 flex items-center justify-center">
                  <CalendarClock size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white tracking-wide flex items-center gap-2">
                    Scheduled Tasks
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/20 font-mono">
                      {activeTasks.length} Active
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Temporary events & reminders that auto-purge after completion
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick Add Form Section */}
            <div className="p-4 border-b border-white/10 shrink-0 bg-white/[0.01]">
              {!isAddFormOpen ? (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400 flex items-center gap-1.5">
                    <Sparkles size={13} className="text-[#00f3ff]" />
                    Tell JARVIS in Live or Text: <span className="text-white italic">"কাল সকাল ৭টায় পড়তে যাব"</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAddFormOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs tracking-wide transition-colors cursor-pointer"
                  >
                    <Plus size={14} />
                    New Task
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCreateTask} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider font-mono">
                      Add Scheduled Task
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddFormOpen(false)}
                      className="text-slate-400 hover:text-white text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                  <input
                    type="text"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Task details (e.g., কাল সকাল ৭টায় পড়তে যাওয়া)"
                    className="w-full bg-white/5 border border-white/10 focus:border-cyan-500/50 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition-colors"
                    autoFocus
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newTime}
                      onChange={(e) => setNewTime(e.target.value)}
                      placeholder="Target time (e.g., কাল সকাল ৭:০০)"
                      className="flex-1 min-w-[140px] bg-white/5 border border-white/10 focus:border-cyan-500/50 rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none transition-colors"
                    />
                    <select
                      value={expiryHours}
                      onChange={(e) => setExpiryHours(Number(e.target.value))}
                      className="bg-[#040816] border border-white/10 text-xs text-slate-300 rounded-xl px-2.5 py-1.5 outline-none focus:border-cyan-500/50"
                    >
                      <option value={12}>Expire in 12 hours</option>
                      <option value={24}>Expire in 24 hours (Tomorrow)</option>
                      <option value={48}>Expire in 2 days</option>
                      <option value={168}>Expire in 1 week</option>
                    </select>
                    <button
                      type="submit"
                      disabled={!newTitle.trim()}
                      className="px-3.5 py-1.5 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs hover:bg-cyan-400 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      Save Task
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Task List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 scrollbar-thin">
              {activeTasks.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center px-4">
                  <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-500 mb-3">
                    <Clock size={24} />
                  </div>
                  <p className="text-sm font-semibold text-slate-300">No scheduled tasks active</p>
                  <p className="text-xs text-slate-500 max-w-xs mt-1">
                    JARVIS automatically detects times when you talk in Text or Live Voice Mode. Try saying:{" "}
                    <span className="text-[#00f3ff] italic">"জার্ভিস, কাল সকাল ৭টায় পড়তে যাব"</span>
                  </p>
                </div>
              ) : (
                activeTasks.map((task) => {
                  const isDone = task.status === "completed";
                  return (
                    <motion.div
                      key={task.id}
                      layout
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                        isDone
                          ? "bg-white/[0.02] border-white/5 opacity-60"
                          : "bg-white/[0.04] border-white/10 hover:border-[#00f3ff]/30 hover:bg-white/[0.06]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTaskStatus(task.id)}
                        className={`mt-0.5 p-1 rounded-lg transition-colors cursor-pointer ${
                          isDone
                            ? "text-emerald-400 bg-emerald-400/10"
                            : "text-slate-500 hover:text-[#00f3ff] bg-white/5"
                        }`}
                        title={isDone ? "Mark as pending" : "Mark as done"}
                      >
                        <CheckCircle2 size={16} />
                      </button>

                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-xs sm:text-sm font-medium leading-relaxed ${
                            isDone ? "line-through text-slate-500" : "text-white"
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          {task.targetTime && (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#00f3ff]/10 text-[#00f3ff] border border-[#00f3ff]/20 font-mono">
                              ⏰ {task.targetTime}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                            <Clock size={10} />
                            {formatRemainingTime(task.expiresAt)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-400/10 transition-colors cursor-pointer"
                        title="Delete task"
                      >
                        <Trash2 size={14} />
                      </button>
                    </motion.div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="p-3 sm:p-4 border-t border-white/10 flex items-center justify-between text-xs text-slate-400 shrink-0 bg-white/[0.01]">
              <span className="font-mono text-[11px]">
                Auto-Purge: Expired tasks self-clean automatically
              </span>
              {activeTasks.length > 0 && (
                <button
                  type="button"
                  onClick={onClearExpiredTasks}
                  className="text-xs text-slate-400 hover:text-white transition-colors"
                >
                  Clean Expired
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
