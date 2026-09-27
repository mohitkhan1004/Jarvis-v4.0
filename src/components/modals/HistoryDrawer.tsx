import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Search, Pin, MessageSquare, Edit3, Trash2, Settings, CalendarClock, ChevronRight, Plug } from "lucide-react";
import { JARVIS_LOGO_BASE64 } from "../../assets/logo";

interface ChatHistoryItem {
  id: string;
  text: string;
  messages?: any[];
  isPinned?: boolean;
  timestamp?: number;
  actualTs?: number;
}

interface HistoryDrawerProps {
  isHistoryDrawerOpen: boolean;
  setIsHistoryDrawerOpen: (val: boolean) => void;
  historyMenuOpenId: string | null;
  setHistoryMenuOpenId: (id: string | null) => void;
  historySearchQuery: string;
  setHistorySearchQuery: (query: string) => void;
  chatHistoryItems: ChatHistoryItem[];
  activeSessionId: string | null;
  isCloudDataLoaded: boolean;
  handleHistoryTouchStart: (id: string) => void;
  handleHistoryTouchEnd: () => void;
  isHistoryLongPressRef: React.MutableRefObject<boolean>;
  loadChatFromHistory: (item: ChatHistoryItem) => void;
  updateAndSyncChatHistory: (fn: (prev: ChatHistoryItem[]) => ChatHistoryItem[]) => void;
  setRenameDialogId: (id: string | null) => void;
  setRenameDialogText: (text: string) => void;
  setDeleteDialogId: (id: string | null) => void;
  setCurrentScreen: (screen: "homepage" | "menu" | "live") => void;
  setMenuSubpage: (page: any) => void;
  onOpenScheduledTasks?: () => void;
  onOpenConnectors?: () => void;
  scheduledTasksCount?: number;
}

const drawerPanelVariants: any = {
  closed: {
    x: "-100%",
    opacity: 0.8,
    transition: {
      type: "spring",
      stiffness: 380,
      damping: 38,
      mass: 0.8,
      staggerChildren: 0.03,
      staggerDirection: -1,
    },
  },
  open: {
    x: 0,
    opacity: 1,
    transition: {
      type: "spring",
      stiffness: 340,
      damping: 32,
      mass: 0.8,
      staggerChildren: 0.04,
      delayChildren: 0.06,
    },
  },
};

const navItemVariants: any = {
  closed: {
    opacity: 0,
    x: -24,
    filter: "blur(6px)",
  },
  open: {
    opacity: 1,
    x: 0,
    filter: "blur(0px)",
    transition: {
      type: "spring",
      stiffness: 350,
      damping: 26,
    },
  },
};

export const HistoryDrawer: React.FC<HistoryDrawerProps> = React.memo(({
  isHistoryDrawerOpen,
  setIsHistoryDrawerOpen,
  historyMenuOpenId,
  setHistoryMenuOpenId,
  historySearchQuery,
  setHistorySearchQuery,
  chatHistoryItems,
  activeSessionId,
  isCloudDataLoaded,
  handleHistoryTouchStart,
  handleHistoryTouchEnd,
  isHistoryLongPressRef,
  loadChatFromHistory,
  updateAndSyncChatHistory,
  setRenameDialogId,
  setRenameDialogText,
  setDeleteDialogId,
  setCurrentScreen,
  setMenuSubpage,
  onOpenScheduledTasks,
  onOpenConnectors,
  scheduledTasksCount,
}) => {
  const [isSearchOpen, setIsSearchOpen] = React.useState(false);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  return (
    <AnimatePresence>
      {isHistoryDrawerOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsHistoryDrawerOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
          />
          <motion.div
            variants={drawerPanelVariants}
            initial="closed"
            animate="open"
            exit="closed"
            className="fixed inset-y-0 left-0 w-[85vw] max-w-[300px] sm:max-w-[320px] md:w-[320px] lg:w-[340px] bg-zinc-950/95 backdrop-blur-2xl shadow-2xl z-50 flex flex-col border-r border-zinc-800/80 safe-pt-area safe-pb-area"
          >
            {/* Overlay backdrop to dismiss context menu when clicking anywhere on screen */}
            {historyMenuOpenId && (
              <div
                className="fixed inset-0 z-40 bg-transparent"
                onClick={(e) => {
                  e.stopPropagation();
                  setHistoryMenuOpenId(null);
                }}
                onTouchStart={(e) => {
                  e.stopPropagation();
                  setHistoryMenuOpenId(null);
                }}
              />
            )}

            {/* Header */}
            <motion.div variants={navItemVariants} className="px-4 py-3.5 sm:px-5 sm:py-4 border-b border-zinc-800/80 flex items-center justify-between shrink-0">
              <div className="flex items-center min-w-0">
                <img src="/app-logo.png" alt="Official Logo" className="h-9 sm:h-11 max-w-[220px] sm:max-w-[260px] object-contain object-left select-none" />
              </div>
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => {
                  setIsSearchOpen((prev) => {
                    const next = !prev;
                    if (next) {
                      setTimeout(() => searchInputRef.current?.focus(), 100);
                    } else {
                      setHistorySearchQuery("");
                    }
                    return next;
                  });
                }}
                className={`p-2 sm:p-2.5 rounded-xl transition-colors cursor-pointer touch-target-mobile flex items-center justify-center shrink-0 ml-2 ${
                  isSearchOpen || historySearchQuery
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800"
                }`}
                title="Search chats"
              >
                <Search size={18} />
              </motion.button>
            </motion.div>

            {/* Expandable Filter Search Input */}
            <AnimatePresence>
              {(isSearchOpen || historySearchQuery) && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden border-b border-zinc-800/80 shrink-0"
                >
                  <div className="px-3 py-2.5">
                    <div className="relative flex items-center">
                      <Search size={14} className="absolute left-3 text-zinc-500 pointer-events-none" />
                      <input
                        ref={searchInputRef}
                        type="text"
                        value={historySearchQuery}
                        onChange={(e) => setHistorySearchQuery(e.target.value)}
                        placeholder="Search chats..."
                        className="w-full bg-zinc-900 border border-zinc-800 focus:border-zinc-600 rounded-xl pl-9 pr-8 py-2 text-xs text-zinc-200 placeholder-zinc-500 outline-none transition-colors"
                      />
                      {historySearchQuery && (
                        <button
                          type="button"
                          onClick={() => setHistorySearchQuery("")}
                          className="absolute right-2.5 p-1 text-zinc-400 hover:text-zinc-200 rounded-md transition-colors cursor-pointer"
                        >
                          <X size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Quick Actions & Shortcuts Section */}
            <motion.div variants={navItemVariants} className="px-2 pt-1 pb-1 border-b border-zinc-800/80 shrink-0 flex flex-col gap-0.5">
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  if (onOpenScheduledTasks) {
                    onOpenScheduledTasks();
                  }
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-900 text-zinc-200 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-zinc-800/80 text-zinc-300 flex items-center justify-center group-hover:bg-zinc-700 transition-colors shrink-0">
                    <CalendarClock size={15} />
                  </span>
                  <div className="flex flex-col text-left">
                    <span className="text-xs font-semibold text-zinc-200 tracking-wide transition-colors">
                      Scheduled Tasks
                    </span>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      {scheduledTasksCount && scheduledTasksCount > 0
                        ? `${scheduledTasksCount} active task${scheduledTasksCount > 1 ? "s" : ""}`
                        : "Manage upcoming events"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {scheduledTasksCount && scheduledTasksCount > 0 ? (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-200 border border-zinc-700 font-mono font-medium">
                      {scheduledTasksCount}
                    </span>
                  ) : (
                    <ChevronRight size={15} className="text-zinc-500 group-hover:text-zinc-300 group-hover:translate-x-0.5 transition-all" />
                  )}
                </div>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  if (onOpenConnectors) {
                    onOpenConnectors();
                  } else {
                    setIsHistoryDrawerOpen(false);
                    setCurrentScreen("menu");
                    setMenuSubpage("connectivity");
                  }
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl hover:bg-zinc-900 text-zinc-200 transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-zinc-800/80 text-zinc-300 flex items-center justify-center group-hover:bg-zinc-700 transition-colors shrink-0">
                    <Plug size={15} />
                  </span>
                  <div className="flex flex-col text-left">
                    <span className="text-xs font-semibold text-zinc-200 tracking-wide transition-colors">
                      Connectors & Tools
                    </span>
                    <span className="text-[10px] text-zinc-400 font-mono">
                      Integrations & extensions
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <ChevronRight size={15} className="text-zinc-500 group-hover:text-zinc-300 group-hover:translate-x-0.5 transition-all" />
                </div>
              </motion.button>
            </motion.div>

            {/* Scroll Area */}
            <div className="flex-1 overflow-y-auto px-2 scrollbar-none pb-4">
              {(() => {
                const getTimestamp = (id: string, ts?: number) =>
                  ts || (id.startsWith("s-") ? parseInt(id.split("-")[1]) || Date.now() : Date.now());
                const validItems = chatHistoryItems
                  .filter((v, i, a) => a.findIndex((t) => t.id === v.id) === i)
                  .filter((item) => (item.messages && item.messages.length > 0) || item.id === activeSessionId)
                  .filter((item) => !historySearchQuery || item.text.toLowerCase().includes(historySearchQuery.toLowerCase()))
                  .map((item) => ({ ...item, actualTs: getTimestamp(item.id, item.timestamp) }))
                  .sort((a, b) => (b.actualTs || 0) - (a.actualTs || 0));

                if (!isCloudDataLoaded) {
                  return (
                    <div className="px-2 py-4 space-y-3">
                      {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div key={i} className="w-full h-10 rounded-xl bg-zinc-800/50 animate-pulse border border-zinc-800" />
                      ))}
                    </div>
                  );
                }

                if (validItems.length === 0) {
                  return <p className="text-sm text-zinc-500 px-4 py-6 text-center font-mono tracking-widest">NO HISTORY LOGS</p>;
                }

                const pinnedItems = validItems.filter((item) => item.isPinned);
                const normalItems = validItems.filter((item) => !item.isPinned);
                const now = new Date();
                now.setHours(0, 0, 0, 0);
                const todayTs = now.getTime();
                const yesterdayTs = todayTs - 86400000;
                const weekTs = todayTs - 86400000 * 7;

                const grouped: Record<string, typeof validItems> = {
                  Today: [],
                  Yesterday: [],
                  "Previous 7 Days": [],
                  Older: [],
                };

                normalItems.forEach((item) => {
                  const ts = item.actualTs || 0;
                  if (ts >= todayTs) grouped.Today.push(item);
                  else if (ts >= yesterdayTs) grouped.Yesterday.push(item);
                  else if (ts >= weekTs) grouped["Previous 7 Days"].push(item);
                  else grouped.Older.push(item);
                });

                const renderItem = (item: typeof validItems[0]) => {
                  const isSelected = activeSessionId === item.id;
                  const isMenuOpen = historyMenuOpenId === item.id;

                  return (
                    <motion.div
                      key={item.id}
                      variants={navItemVariants}
                      whileTap={{ scale: 0.98 }}
                      className={`group relative flex items-center justify-between px-2.5 py-2.5 rounded-xl hover:bg-zinc-800/80 transition-all cursor-pointer select-none ${
                        isSelected ? "bg-zinc-800 border border-zinc-700" : "border border-transparent"
                      } ${isMenuOpen ? "z-50" : "z-0"}`}
                      onMouseDown={() => handleHistoryTouchStart(item.id)}
                      onMouseUp={handleHistoryTouchEnd}
                      onMouseLeave={handleHistoryTouchEnd}
                      onTouchStart={() => handleHistoryTouchStart(item.id)}
                      onTouchEnd={handleHistoryTouchEnd}
                      onTouchMove={handleHistoryTouchEnd}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setHistoryMenuOpenId(item.id);
                      }}
                      onClick={() => {
                        if (historyMenuOpenId) {
                          setHistoryMenuOpenId(null);
                          return;
                        }
                        if (isHistoryLongPressRef.current) {
                          isHistoryLongPressRef.current = false;
                          return;
                        }
                        loadChatFromHistory(item);
                        setIsHistoryDrawerOpen(false);
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
                        {item.isPinned ? (
                          <span className="w-5 h-5 rounded flex items-center justify-center bg-zinc-700 text-zinc-200 shrink-0 border border-zinc-600">
                            <Pin size={12} className="text-zinc-200" />
                          </span>
                        ) : (
                          <MessageSquare size={16} className={isSelected ? "text-zinc-200 shrink-0" : "text-zinc-400 shrink-0"} />
                        )}
                        <div className={`truncate text-sm font-sans ${isSelected ? "text-zinc-100 font-bold" : "text-zinc-300"}`}>
                          {item.text}
                        </div>
                      </div>

                      <AnimatePresence>
                        {isMenuOpen && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: -5 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: -5 }}
                            className="absolute right-2 top-8 w-40 bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl z-50 overflow-hidden flex flex-col p-1"
                            onClick={(e) => e.stopPropagation()}
                            onPointerDown={(e) => e.stopPropagation()}
                            onTouchStart={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setHistoryMenuOpenId(null);
                                updateAndSyncChatHistory((prev) =>
                                  prev.map((c) => (c.id === item.id ? { ...c, isPinned: !c.isPinned } : c))
                                );
                              }}
                              className="w-full text-left px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors flex items-center gap-2 cursor-pointer"
                            >
                              <Pin size={13} className={item.isPinned ? "text-zinc-200" : "text-zinc-400"} />
                              <span>{item.isPinned ? "Unpin Chat" : "Pin Chat"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setHistoryMenuOpenId(null);
                                setRenameDialogId(item.id);
                                setRenameDialogText(item.text);
                              }}
                              className="w-full text-left px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors flex items-center gap-2 cursor-pointer"
                            >
                              <Edit3 size={13} className="text-zinc-400" />
                              <span>Rename</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setHistoryMenuOpenId(null);
                                setDeleteDialogId(item.id);
                              }}
                              className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 rounded-lg transition-colors flex items-center gap-2 cursor-pointer"
                            >
                              <Trash2 size={13} className="text-rose-400" />
                              <span>Delete</span>
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                };

                return (
                  <div className="flex flex-col gap-4 mt-2">
                    {pinnedItems.length > 0 && (
                      <div className="flex flex-col gap-0.5">
                        <motion.div variants={navItemVariants} className="px-3 pt-1 pb-2 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                          Pinned
                        </motion.div>
                        {pinnedItems.map(renderItem)}
                      </div>
                    )}
                    {Object.entries(grouped).map(([groupName, items]) => {
                      if (items.length === 0) return null;
                      return (
                        <div key={groupName} className="flex flex-col gap-0.5">
                          <motion.div variants={navItemVariants} className="px-3 pt-1 pb-2 text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                            {groupName}
                          </motion.div>
                          {items.map(renderItem)}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            {/* Footer / Settings */}
            <motion.div variants={navItemVariants} className="flex-shrink-0 border-t border-zinc-800 px-2.5 py-2 pb-[max(8px,env(safe-area-inset-bottom))] bg-zinc-950">
              <motion.button
                type="button"
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setIsHistoryDrawerOpen(false);
                  setCurrentScreen("menu");
                  setMenuSubpage("index");
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800 transition-colors text-zinc-300 hover:text-zinc-100 font-sans cursor-pointer text-xs"
              >
                <span className="w-7 h-7 rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-300 shrink-0 border border-zinc-700">
                  <Settings size={14} />
                </span>
                <span className="font-medium tracking-wide">Settings</span>
              </motion.button>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
});
