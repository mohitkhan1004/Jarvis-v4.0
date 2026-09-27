import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Camera, Check } from "lucide-react";
import { JARVIS_LOGO_BASE64 } from "../../assets/logo";
import { auth } from "../../firebase";

interface OnboardingModalProps {
  showWelcomeOnboarding: boolean;
  setShowWelcomeOnboarding: (val: boolean) => void;
  username: string;
  gmail: string;
  avatarImage: string;
  avatarInitials: string;
  handleAvatarUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onboardingNickname: string;
  setOnboardingNickname: (val: string) => void;
  onboardingOccupation: string;
  setOnboardingOccupation: (val: string) => void;
  onboardingAbout: string;
  setOnboardingAbout: (val: string) => void;
  nicknameMemory: string;
  setNicknameMemory: (val: string) => void;
  occupationMemory: string;
  setOccupationMemory: (val: string) => void;
  moreAboutUser: string;
  setMoreAboutUser: (val: string) => void;
  syncUserProfileToCloud: (key: string, data: any) => Promise<any>;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = React.memo(({
  showWelcomeOnboarding,
  setShowWelcomeOnboarding,
  username,
  gmail,
  avatarImage,
  avatarInitials,
  handleAvatarUpload,
  onboardingNickname,
  setOnboardingNickname,
  onboardingOccupation,
  setOnboardingOccupation,
  onboardingAbout,
  setOnboardingAbout,
  nicknameMemory,
  setNicknameMemory,
  occupationMemory,
  setOccupationMemory,
  moreAboutUser,
  setMoreAboutUser,
  syncUserProfileToCloud,
}) => {
  return (
    <AnimatePresence>
      {showWelcomeOnboarding && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[9999] bg-[#030712]/85 backdrop-blur-2xl flex items-center justify-center p-4 overflow-y-auto select-none"
        >
          {/* Backdrop container */}

          <motion.div
            initial={{ scale: 0.95, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: -20 }}
            className="w-full max-w-md bg-[#18191c] border border-zinc-800/90 rounded-2xl p-6 sm:p-8 backdrop-blur-2xl relative z-10 shadow-2xl my-auto select-none"
          >
            {/* Header with Official Logo */}
            <div className="flex flex-col items-center mb-6 text-center">
              <div className="mb-3 flex items-center justify-center">
                <img src="/app-logo.png" alt="Official Logo" className="h-10 sm:h-12 max-w-[220px] object-contain select-none" />
              </div>
              <h1 className="text-lg sm:text-xl font-bold tracking-[0.15em] text-zinc-100 uppercase text-center font-sans mt-1">
                WELCOME TO JARVIS
              </h1>
              <p className="text-[10px] font-mono tracking-[0.2em] text-zinc-400 uppercase mt-1 text-center">
                OPERATOR PROFILE & MEMORY CONFIGURATION
              </p>
            </div>

            {/* Profile Picture Upload Section */}
            <div className="flex flex-col items-center mb-6">
              <div className="relative shrink-0 select-none">
                <div
                  onClick={() => document.getElementById("welcome-avatar-input")?.click()}
                  className="w-24 h-24 rounded-full border-2 border-zinc-700 bg-zinc-900 hover:border-zinc-500 overflow-hidden flex items-center justify-center font-bold text-zinc-100 text-2xl uppercase cursor-pointer group transition-all shadow-md"
                >
                  {avatarImage ? (
                    <img src={avatarImage} alt="Profile Avatar" className="w-full h-full object-cover group-hover:scale-105 transition-transform" referrerPolicy="no-referrer" />
                  ) : (
                    avatarInitials || username.charAt(0) || "U"
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => document.getElementById("welcome-avatar-input")?.click()}
                  className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-zinc-100 text-zinc-950 flex items-center justify-center cursor-pointer hover:bg-white active:scale-90 transition-all shadow-md font-bold border border-zinc-300"
                  title="Upload Profile Picture"
                >
                  <Camera size={14} />
                </button>
                <input
                  type="file"
                  id="welcome-avatar-input"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarUpload}
                />
              </div>
              <span className="text-[10px] font-mono text-zinc-400 mt-2 tracking-wider">TAP TO SET PROFILE PHOTO</span>
            </div>

            {/* Core Memories & Personalization Inputs */}
            <div className="space-y-4 mb-6">
              <div>
                <label className="text-[10px] font-semibold text-zinc-400 tracking-wider uppercase mb-1.5 block">
                  PREFERRED NICKNAME / CALL SIGN (NICKNAME MEMORY)
                </label>
                <input
                  type="text"
                  value={onboardingNickname}
                  onChange={(e) => setOnboardingNickname(e.target.value)}
                  placeholder="e.g. Boss, Captain, Sir"
                  className="w-full bg-[#121316] border border-zinc-800 focus:border-zinc-600 rounded-xl px-4 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-600 outline-none transition-colors"
                />
              </div>

              <div>
                <label className="text-[10px] font-semibold text-zinc-400 tracking-wider uppercase mb-1.5 block">
                  PROFESSION / ROLE (OCCUPATION MEMORY)
                </label>
                <input
                  type="text"
                  value={onboardingOccupation}
                  onChange={(e) => setOnboardingOccupation(e.target.value)}
                  placeholder="e.g. AI Researcher, Developer, Engineer"
                  className="w-full bg-[#121316] border border-zinc-800 focus:border-zinc-600 rounded-xl px-4 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-600 outline-none transition-colors"
                />
              </div>

              <div>
                <label className="text-[10px] font-semibold text-zinc-400 tracking-wider uppercase mb-1.5 block">
                  MORE ABOUT YOU (LONG-TERM MEMORY)
                </label>
                <textarea
                  value={onboardingAbout}
                  onChange={(e) => setOnboardingAbout(e.target.value)}
                  placeholder="Share any background, preferences, or goals for Jarvis to keep in memory..."
                  rows={2}
                  className="w-full bg-[#121316] border border-zinc-800 focus:border-zinc-600 rounded-xl p-3 text-xs text-zinc-100 placeholder:text-zinc-600 outline-none transition-colors resize-none"
                />
              </div>
            </div>

            {/* Action Buttons: Save & Enter vs Skip */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  const finalNick = onboardingNickname.trim() || nicknameMemory;
                  const finalOcc = onboardingOccupation.trim() || occupationMemory;
                  const finalAbout = onboardingAbout.trim() || moreAboutUser;

                  if (onboardingNickname.trim()) setNicknameMemory(finalNick);
                  if (onboardingOccupation.trim()) setOccupationMemory(finalOcc);
                  if (onboardingAbout.trim()) setMoreAboutUser(finalAbout);

                  try {
                    const uid = auth?.currentUser?.uid;
                    if (uid) {
                      localStorage.setItem(`jarvis_nickname_memory_${uid}`, finalNick);
                      localStorage.setItem(`jarvis_occupation_memory_${uid}`, finalOcc);
                      localStorage.setItem(`jarvis_more_about_user_${uid}`, finalAbout);
                    }
                  } catch (_) {}

                  // Sync to cloud
                  const activeEmail = (gmail || "").trim() || username;
                  if (activeEmail) {
                    syncUserProfileToCloud(activeEmail, {
                      nicknameMemory: finalNick,
                      occupationMemory: finalOcc,
                      moreAboutUser: finalAbout,
                      avatarImage,
                      avatarInitials
                    }).catch(() => {});
                  }

                  setShowWelcomeOnboarding(false);
                }}
                className="w-full cursor-pointer bg-zinc-100 hover:bg-white text-zinc-950 py-3 rounded-xl text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-all shadow-md active:scale-[0.99]"
              >
                <Check size={15} />
                <span>SAVE & ENTER JARVIS</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowWelcomeOnboarding(false);
                }}
                className="w-full cursor-pointer bg-transparent hover:bg-zinc-800/60 text-zinc-400 hover:text-zinc-200 py-2.5 rounded-xl text-xs font-semibold tracking-wider uppercase transition-colors"
              >
                Skip for now
              </button>
            </div>

            <p className="text-[10px] font-mono text-zinc-500 text-center mt-3">
              You can always update your profile & memories later in Settings.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
});
