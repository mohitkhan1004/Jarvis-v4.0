import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CalendarClock, Plus, Trash2, CheckCircle2, Clock, Sparkles, Filter, Check, AlertCircle } from "lucide-react";
import { ScheduledTask } from "../../types";

interface ScheduledTasksViewProps {
  tasks: ScheduledTask[];
  onAddTask: (task: Omit<ScheduledTask, "id" | "createdAt" | "status">) => void;
  onDeleteTask: (id: string) => void;
  onToggleTaskStatus: (id: string) => void;
  onClearExpiredTasks: () => void;
  onBack?: () => void;
}

export const ScheduledTasksView: React.FC<ScheduledTasksViewProps> = ({
  tasks,
  onAddTask,
  onDeleteTask,
  onToggleTaskStatus,
  onClearExpiredTasks,
  onBack,
}) => {
  const [newTitle, setNewTitle] = useState("");
  const [newTime, setNewTime] = useState("");
  const [expiryHours, setExpiryHours] = useState(24);
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "pending" | "completed">("all");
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
    if (diffMs <= 0) return "Expired (Auto-Purging)";
    const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    if (diffHrs > 24) {
      const days = Math.floor(diffHrs / 24);
      return `${days}d ${diffHrs % 24}h remaining`;
    }
    if (diffHrs > 0) return `${diffHrs}h ${diffMins}m remaining`;
    return `${diffMins}m remaining`;
  };

  const pendingTasks = tasks.filter((t) => t.status !== "completed" && t.status !== "expired");
  const completedTasks = tasks.filter((t) => t.status === "completed");

  const filteredTasks = tasks.filter((t) => {
    if (filter === "pending") return t.status !== "completed";
    if (filter === "completed") return t.status === "completed";
    return true;
  });

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden text-zinc-100 font-sans">
      {/* Top Banner / System Summary Card (Clean, matte, no glow) */}
      <div className="shrink-0 mb-4 p-4 rounded-2xl bg-[#18191c] border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 select-none">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center shrink-0">
            <CalendarClock size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-white tracking-wide font-mono uppercase">
                Scheduled Memories & Tasks
              </h2>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700 font-mono font-bold">
                {pendingTasks.length} Active
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Dual-layer memory: upcoming events automatically purge when expired
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsAddFormOpen(!isAddFormOpen)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-200 hover:bg-white text-zinc-950 font-bold text-xs tracking-wide transition-colors cursor-pointer select-none shadow-sm"
          >
            <Plus size={14} strokeWidth={2.5} />
            <span>{isAddFormOpen ? "Close Form" : "New Task"}</span>
          </button>

          {completedTasks.length > 0 && (
            <button
              type="button"
              onClick={onClearExpiredTasks}
              className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 text-xs font-medium transition-colors cursor-pointer"
            >
              Clear Completed
            </button>
          )}
        </div>
      </div>

      {/* Inline Create Task Card */}
      <AnimatePresence>
        {isAddFormOpen && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            onSubmit={handleCreateTask}
            className="shrink-0 mb-4 p-4 rounded-2xl bg-[#18191c] border border-zinc-800 space-y-3 overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-zinc-200 uppercase tracking-wider font-mono">
                  Create Scheduled Event
                </span>
                <span className="text-[11px] text-zinc-400">
                  (Or simply tell JARVIS via voice/text anytime)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsAddFormOpen(false)}
                className="text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="What is scheduled? (e.g. কাল সকাল ৭টায় পড়তে যাওয়া / Morning Physics Revision)"
                className="w-full bg-zinc-900 border border-zinc-700 focus:border-zinc-500 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 outline-none transition-colors"
                autoFocus
              />

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex-1 min-w-[200px]">
                  <input
                    type="text"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    placeholder="When is it? (e.g. কাল সকাল ৭:০০ / Tomorrow 7 AM)"
                    className="w-full bg-zinc-900 border border-zinc-700 focus:border-zinc-500 rounded-xl px-3.5 py-2 text-xs text-white placeholder-zinc-500 outline-none transition-colors"
                  />
                </div>

                <div className="w-48">
                  <select
                    value={expiryHours}
                    onChange={(e) => setExpiryHours(Number(e.target.value))}
                    className="w-full bg-zinc-900 border border-zinc-700 text-xs text-zinc-300 rounded-xl px-3 py-2 outline-none focus:border-zinc-500"
                  >
                    <option value={12}>Auto-purge in 12 hours</option>
                    <option value={24}>Auto-purge in 24 hours</option>
                    <option value={48}>Auto-purge in 2 days</option>
                    <option value={168}>Auto-purge in 1 week</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={!newTitle.trim()}
                  className="px-4 py-2 rounded-xl bg-zinc-200 hover:bg-white text-zinc-950 font-bold text-xs disabled:opacity-50 transition-colors cursor-pointer select-none shadow-sm"
                >
                  Save Task
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Filter Tabs Bar (Clean pill design, no glow) */}
      <div className="shrink-0 flex items-center justify-between pb-3 border-b border-zinc-800 select-none">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
          {(
            [
              { id: "all", label: "All Tasks", count: tasks.length },
              { id: "pending", label: "Pending", count: pendingTasks.length },
              { id: "completed", label: "Completed", count: completedTasks.length },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                filter === tab.id
                  ? "bg-zinc-800 text-white shadow-sm"
                  : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
              }`}
            >
              <span>{tab.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-md font-mono ${
                filter === tab.id ? "bg-zinc-700 text-white" : "bg-zinc-800 text-zinc-400"
              }`}>
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-xs text-zinc-400">
          <Sparkles size={13} className="text-zinc-400" />
          <span>Natural speech input supported in Bengali & English</span>
        </div>
      </div>

      {/* Task List / Scroll Container */}
      <div className="flex-1 overflow-y-auto pt-3 pb-6 space-y-2.5 scrollbar-thin pr-1">
        {filteredTasks.length === 0 ? (
          <div className="py-16 flex flex-col items-center justify-center text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 mb-3.5">
              <CalendarClock size={26} strokeWidth={1.75} />
            </div>
            <h3 className="text-sm font-semibold text-zinc-200">
              {filter === "all"
                ? "No Scheduled Tasks"
                : filter === "pending"
                ? "No Pending Tasks"
                : "No Completed Tasks"}
            </h3>
            <p className="text-xs text-zinc-400 max-w-sm mt-1 leading-relaxed">
              Tell JARVIS in Live Voice or text chat:{" "}
              <span className="text-zinc-300 font-medium">"কাল সকাল ৭টায় পড়তে যাব"</span> or{" "}
              <span className="text-zinc-300 font-medium">"Remind me about meeting tomorrow at 3 PM"</span>.
              JARVIS will recognize the time and automatically track it.
            </p>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const isDone = task.status === "completed";
            return (
              <motion.div
                key={task.id}
                layout
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className={`p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                  isDone
                    ? "bg-zinc-900/30 border-zinc-800/60 opacity-60"
                    : "bg-[#18191c] border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/40"
                }`}
              >
                {/* Complete Status Checkbox */}
                <button
                  type="button"
                  onClick={() => onToggleTaskStatus(task.id)}
                  className={`mt-0.5 p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                    isDone
                      ? "text-emerald-400 bg-emerald-500/10 border border-emerald-500/20"
                      : "text-zinc-500 hover:text-zinc-300 bg-zinc-900 border border-zinc-800"
                  }`}
                  title={isDone ? "Mark as pending" : "Mark as completed"}
                >
                  <CheckCircle2 size={16} />
                </button>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <p
                    className={`text-xs sm:text-sm font-medium leading-relaxed select-text ${
                      isDone ? "line-through text-zinc-500" : "text-white"
                    }`}
                  >
                    {task.title}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    {task.targetTime && (
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 font-mono flex items-center gap-1">
                        <Clock size={11} className="text-zinc-400" />
                        <span>{task.targetTime}</span>
                      </span>
                    )}

                    <span className="text-[10px] text-zinc-400 font-mono flex items-center gap-1">
                      <span>•</span>
                      <span>{formatRemainingTime(task.expiresAt)}</span>
                    </span>

                    {isDone && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
                        Completed
                      </span>
                    )}
                  </div>
                </div>

                {/* Delete Action */}
                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                  title="Delete task"
                >
                  <Trash2 size={15} />
                </button>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Clean Footer Note */}
      <div className="shrink-0 pt-3 border-t border-zinc-800 flex items-center justify-between text-[11px] text-zinc-500 font-mono select-none">
        <span>Dual-Layer Memory: Auto-purges when completed or expired</span>
        <span>JARVIS Engine v2.5</span>
      </div>
    </div>
  );
};
