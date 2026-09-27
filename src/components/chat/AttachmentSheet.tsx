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
            className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm cursor-pointer"
            onClick={() => setIsAttachmentSheetOpen(false)}
            onTouchStart={() => setIsAttachmentSheetOpen(false)}
          />
          {/* Floating Popover Card */}
          <motion.div
            variants={slideHorizontalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            transition={{ type: "spring", damping: 26, stiffness: 340 }}
            className="fixed bottom-[85px] left-3 sm:left-6 z-[100] w-[230px] sm:w-[250px] bg-[#18191c] border border-zinc-800 rounded-2xl p-2 backdrop-blur-xl select-none font-sans shadow-2xl"
          >
            <div className="flex flex-col gap-1">
              {/* Option 1: Camera */}
              <button
                type="button"
                onClick={() => {
                  setIsAttachmentSheetOpen(false);
                  cameraInputRef.current?.click();
                }}
                className="flex items-center gap-3.5 w-full px-3 py-2.5 rounded-xl hover:bg-zinc-800/80 active:bg-zinc-700/60 transition-all cursor-pointer group text-left active:scale-[0.98]"
              >
                <div className="w-9 h-9 rounded-xl bg-zinc-800/90 border border-zinc-700/80 flex items-center justify-center text-zinc-300 group-hover:text-zinc-100 group-hover:scale-105 transition-all shrink-0">
                  <Camera size={18} />
                </div>
                <span className="text-sm font-medium text-zinc-200 group-hover:text-zinc-100 font-sans">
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
                className="flex items-center gap-3.5 w-full px-3 py-2.5 rounded-xl hover:bg-zinc-800/80 active:bg-zinc-700/60 transition-all cursor-pointer group text-left active:scale-[0.98]"
              >
                <div className="w-9 h-9 rounded-xl bg-zinc-800/90 border border-zinc-700/80 flex items-center justify-center text-zinc-300 group-hover:text-zinc-100 group-hover:scale-105 transition-all shrink-0">
                  <ImageIcon size={18} />
                </div>
                <span className="text-sm font-medium text-zinc-200 group-hover:text-zinc-100 font-sans">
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
                className="flex items-center gap-3.5 w-full px-3 py-2.5 rounded-xl hover:bg-zinc-800/80 active:bg-zinc-700/60 transition-all cursor-pointer group text-left active:scale-[0.98]"
              >
                <div className="w-9 h-9 rounded-xl bg-zinc-800/90 border border-zinc-700/80 flex items-center justify-center text-zinc-300 group-hover:text-zinc-100 group-hover:scale-105 transition-all shrink-0">
                  <FileText size={18} />
                </div>
                <span className="text-sm font-medium text-zinc-200 group-hover:text-zinc-100 font-sans">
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

