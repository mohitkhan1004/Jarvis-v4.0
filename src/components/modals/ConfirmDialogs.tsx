import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { LogOut } from "lucide-react";
import { slideHorizontalVariants } from "../../lib/motion";

interface ChatHistoryItem {
  id: string;
  text: string;
  messages?: any[];
  isPinned?: boolean;
  actualTs?: number;
  timestamp?: number;
}

interface RenameDialogProps {
  renameDialogId: string | null;
  setRenameDialogId: (id: string | null) => void;
  renameDialogText: string;
  setRenameDialogText: (text: string) => void;
  updateAndSyncChatHistory: (fn: (prev: ChatHistoryItem[]) => ChatHistoryItem[]) => void;
}

export const RenameDialog: React.FC<RenameDialogProps> = React.memo(({
  renameDialogId,
  setRenameDialogId,
  renameDialogText,
  setRenameDialogText,
  updateAndSyncChatHistory,
}) => {
  return (
    <AnimatePresence>
      {renameDialogId && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
        >
          <motion.div
            variants={slideHorizontalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="bg-[#18191c] backdrop-blur-xl border border-zinc-800 rounded-2xl shadow-2xl p-5 w-full max-w-sm flex flex-col gap-4 relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-zinc-500 to-transparent opacity-40" />
            
            <h3 className="text-zinc-100 font-bold tracking-wide text-sm uppercase font-mono">Rename Chat</h3>
            
            <input
              type="text"
              value={renameDialogText}
              onChange={(e) => setRenameDialogText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && renameDialogText.trim()) {
                  updateAndSyncChatHistory((prev) =>
                    prev.map((c) => (c.id === renameDialogId ? { ...c, text: renameDialogText.trim() } : c))
                  );
                  setRenameDialogId(null);
                }
              }}
              className="w-full bg-[#121316] border border-zinc-700/80 rounded-xl px-4 py-3 text-zinc-100 outline-none focus:border-zinc-500 transition-all font-sans text-sm placeholder:text-zinc-500"
              placeholder="Conversation name..."
              autoFocus
            />

            <div className="flex items-center gap-3 mt-2">
              <button
                type="button"
                onClick={() => setRenameDialogId(null)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-700 bg-zinc-800/80 text-zinc-300 font-bold text-xs uppercase tracking-wider hover:bg-zinc-700 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (renameDialogText.trim()) {
                    updateAndSyncChatHistory((prev) =>
                      prev.map((c) => (c.id === renameDialogId ? { ...c, text: renameDialogText.trim() } : c))
                    );
                    setRenameDialogId(null);
                  }
                }}
                disabled={!renameDialogText.trim()}
                className="flex-1 py-2.5 rounded-xl bg-zinc-200 text-zinc-950 font-bold text-xs uppercase tracking-wider hover:bg-white disabled:opacity-50 transition-all cursor-pointer"
              >
                Rename
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});

interface DeleteDialogProps {
  deleteDialogId: string | null;
  setDeleteDialogId: (id: string | null) => void;
  chatHistoryItems: ChatHistoryItem[];
  updateAndSyncChatHistory: (fn: (prev: ChatHistoryItem[]) => ChatHistoryItem[]) => void;
  setUndoSnackbarItem: (item: ChatHistoryItem | null) => void;
  activeSessionId: string | null;
  setActiveSessionId: (id: string | null) => void;
  setMessages: (msgs: any[]) => void;
  getInitialWelcomeMessage: () => any[];
}

export const DeleteDialog: React.FC<DeleteDialogProps> = React.memo(({
  deleteDialogId,
  setDeleteDialogId,
  chatHistoryItems,
  updateAndSyncChatHistory,
  setUndoSnackbarItem,
  activeSessionId,
  setActiveSessionId,
  setMessages,
  getInitialWelcomeMessage,
}) => {
  return (
    <AnimatePresence>
      {deleteDialogId && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
        >
          <motion.div
            variants={slideHorizontalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="bg-[#18191c] backdrop-blur-xl border border-red-500/30 rounded-2xl shadow-2xl p-5 w-full max-w-sm flex flex-col gap-4 relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent opacity-40" />
            
            <div className="flex flex-col gap-2 text-center items-center mt-2">
              <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mb-2">
                <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  <line x1="10" y1="11" x2="10" y2="17"></line>
                  <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
              </div>
              <h3 className="text-zinc-100 font-bold tracking-wide text-lg font-sans">Delete this chat?</h3>
              <p className="text-zinc-400 text-sm font-sans">This action cannot be undone.</p>
            </div>

            <div className="flex items-center gap-3 mt-4">
              <button
                type="button"
                onClick={() => setDeleteDialogId(null)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-700 bg-zinc-800/80 text-zinc-300 font-bold text-xs uppercase tracking-wider hover:bg-zinc-700 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const itemToDelete = chatHistoryItems.find((c) => c.id === deleteDialogId);
                  if (itemToDelete) {
                    updateAndSyncChatHistory((prev) => prev.filter((c) => c.id !== deleteDialogId));
                    setUndoSnackbarItem(itemToDelete);
                    if (activeSessionId === deleteDialogId) {
                      setActiveSessionId(null);
                      setMessages(getInitialWelcomeMessage());
                    }
                    
                    // Auto-hide snackbar after 5 seconds
                    setTimeout(() => {
                      setUndoSnackbarItem(null);
                    }, 5000);
                  }
                  setDeleteDialogId(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer shadow-sm"
              >
                Delete
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});

interface LogoutModalProps {
  isLogoutModalOpen: boolean;
  setIsLogoutModalOpen: (val: boolean) => void;
  textLanguage: string;
  handleLogOut: () => void;
}

export const LogoutModal: React.FC<LogoutModalProps> = React.memo(({
  isLogoutModalOpen,
  setIsLogoutModalOpen,
  textLanguage,
  handleLogOut,
}) => {
  return (
    <AnimatePresence>
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <motion.div
            variants={slideHorizontalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="w-full max-w-sm bg-[#18191c] border border-zinc-800 rounded-3xl p-6 text-center relative overflow-hidden shadow-2xl"
          >
            {/* Background container */}

            <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center mx-auto mb-4">
              <LogOut size={26} />
            </div>

            <h3 className="text-base font-bold text-zinc-100 mb-2 tracking-wide font-sans uppercase">
              {textLanguage === "Bengali" ? "লগ আউট নিশ্চিতকরণ" : textLanguage === "Hindi" ? "लॉग आउट की पुष्टि" : "Log Out Confirmation"}
            </h3>

            <p className="text-xs text-zinc-400 leading-relaxed mb-6 font-sans">
              {textLanguage === "Bengali"
                ? "আপনি কি নিশ্চিত যে আপনি আপনার অ্যাকাউন্ট থেকে লগ আউট করতে চান? সমস্ত তথ্য নিরাপদ থাকবে।"
                : textLanguage === "Hindi"
                ? "क्या आप निश्चित रूप से अपने खाते से लॉग आउट करना चाहते हैं? सभी जानकारी सुरक्षित रहेगी।"
                : "Are you sure you want to log out of your JARVIS session? All active cloud synchronization and memories will remain safely backed up."}
            </p>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsLogoutModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-700 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 font-bold text-xs uppercase tracking-wider transition-all cursor-pointer active:scale-95"
              >
                {textLanguage === "Bengali" ? "বাতিল" : textLanguage === "Hindi" ? "रद्द करें" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLogoutModalOpen(false);
                  handleLogOut();
                }}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer active:scale-95 shadow-sm"
              >
                {textLanguage === "Bengali" ? "লগ আউট করুন" : textLanguage === "Hindi" ? "লॉग आउट करें" : "Log Out"}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
});
