import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, Image as ImageIcon, FileText } from 'lucide-react';
import { slideHorizontalVariants } from '../../lib/motion';

interface AttachmentSheetProps {
  isAttachmentSheetOpen: boolean;
  setIsAttachmentSheetOpen: (val: boolean) => void;
  cameraInputRef: React.RefObject<HTMLInputElement>;
  imageInputRef: React.RefObject<HTMLInputElement>;
  docInputRef: React.RefObject<HTMLInputElement>;
}

export const AttachmentSheet = React.memo(function AttachmentSheet({
  isAttachmentSheetOpen,
  setIsAttachmentSheetOpen,
  cameraInputRef,
  imageInputRef,
  docInputRef
}: AttachmentSheetProps) {
  return (
    <AnimatePresence>
      {isAttachmentSheetOpen && (
        <>
          {/* Smooth Dimmed Backdrop */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-[2px] cursor-pointer"
            onClick={() => setIsAttachmentSheetOpen(false)}
            onTouchStart={() => setIsAttachmentSheetOpen(false)}
          />
          {/* ChatGPT-style Floating Popover Card */}
          <motion.div
            variants={slideHorizontalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            transition={{ type: "spring", damping: 26, stiffness: 340 }}
            className="fixed bottom-[85px] left-3 sm:left-6 z-[100] w-[230px] sm:w-[250px] bg-[#070c1f]/95 border border-[#00f3ff]/30 rounded-2xl p-2 backdrop-blur-2xl select-none font-sans"
          >
            <div className="flex flex-col gap-1">
              {/* Option 1: Camera */}
              <button
                type="button"
                onClick={() => {
                  setIsAttachmentSheetOpen(false);
                  cameraInputRef.current?.click();
                }}
                className="flex items-center gap-3.5 w-full px-3 py-2.5 rounded-xl hover:bg-[#00f3ff]/15 active:bg-[#00f3ff]/25 transition-all cursor-pointer group text-left active:scale-98"
              >
                <div className="w-9 h-9 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-[#00f3ff] group-hover:scale-105 transition-transform shrink-0">
                  <Camera size={18} />
                </div>
                <span className="text-sm font-semibold text-slate-100 group-hover:text-[#00f3ff] font-sans">
                  Camera
                </span>
              </button>

              {/* Option 2: Photos / Gallery */}
              <button
                type="button"
                onClick={() => {
                  setIsAttachmentSheetOpen(false);
                  imageInputRef.current?.click();
                }}
                className="flex items-center gap-3.5 w-full px-3 py-2.5 rounded-xl hover:bg-[#00f3ff]/15 active:bg-[#00f3ff]/25 transition-all cursor-pointer group text-left active:scale-98"
              >
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 group-hover:scale-105 transition-transform shrink-0">
                  <ImageIcon size={18} />
                </div>
                <span className="text-sm font-semibold text-slate-100 group-hover:text-purple-300 font-sans">
                  Photos / Gallery
                </span>
              </button>

              {/* Option 3: Files / PDF */}
              <button
                type="button"
                onClick={() => {
                  setIsAttachmentSheetOpen(false);
                  docInputRef.current?.click();
                }}
                className="flex items-center gap-3.5 w-full px-3 py-2.5 rounded-xl hover:bg-[#00f3ff]/15 active:bg-[#00f3ff]/25 transition-all cursor-pointer group text-left active:scale-98"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform shrink-0">
                  <FileText size={18} />
                </div>
                <span className="text-sm font-semibold text-slate-100 group-hover:text-emerald-300 font-sans">
                  Files / PDF
                </span>
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
});

