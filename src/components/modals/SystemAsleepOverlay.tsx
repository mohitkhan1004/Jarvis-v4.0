import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Power } from 'lucide-react';

interface SystemAsleepOverlayProps {
  isSystemAsleep: boolean;
  setIsSystemAsleep: (val: boolean) => void;
  username: string;
}

export const SystemAsleepOverlay = React.memo(function SystemAsleepOverlay({
  isSystemAsleep,
  setIsSystemAsleep,
  username
}: SystemAsleepOverlayProps) {
  return (
    <AnimatePresence>
      {isSystemAsleep && (
        <motion.div
          key="lock-sleep-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: "easeInOut" }}
          className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-2xl flex flex-col items-center justify-center p-6 text-center select-none"
        >
          {/* Ambient cyber pulse backdrops */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,243,255,0.06)_0%,transparent_70%)] pointer-events-none" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full border border-cyan-500/10 animate-ping will-change-transform opacity-30 pointer-events-none" style={{ animationDuration: "3s" }} />

          <div className="flex flex-col items-center relative z-10 max-w-sm">
            {/* Pulsing standby power ring */}
            <button
              type="button"
              onClick={() => {
                setIsSystemAsleep(false);
              }}
              className="w-20 h-20 rounded-full bg-black/40 border border-[#00f3ff]/40 flex items-center justify-center text-[#00f3ff] hover:text-white hover:border-[#00f3ff] hover:transition-all cursor-pointer relative"
            >
              <div className="absolute inset-0 rounded-full bg-[#00f3ff]/10 animate-ping will-change-transform opacity-60 pointer-events-none" style={{ animationDuration: "2s" }} />
              <Power size={32} className="animate-pulse" />
            </button>

            <h2 className="text-lg font-black tracking-[0.2em] text-white uppercase mt-6 font-sans">
              JARVIS STANDBY
            </h2>
            <p className="text-[10px] font-mono tracking-widest text-[#00f3ff]/75 font-semibold uppercase leading-none mt-1">
              Deep Neural Sleep Mode
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});

