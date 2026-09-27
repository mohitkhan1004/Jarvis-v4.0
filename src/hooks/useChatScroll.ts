import React, { useEffect, useRef } from "react";

export function useChatScroll(
  chatContainerRef: React.RefObject<HTMLDivElement | null>,
  messages: any[],
  currentScreen: string,
  activeSessionId: string | null,
  faceStatus: string
) {
  const prevMessagesLengthRef = useRef(messages.length);
  const prevActiveSessionIdRef = useRef(activeSessionId);
  const isUserNearBottomRef = useRef(true);

  // Monitor user scroll position to avoid breaking user manual reading
  useEffect(() => {
    const el = chatContainerRef.current;
    if (!el) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      // If user is within 140px of bottom, consider them "at bottom"
      isUserNearBottomRef.current = scrollHeight - scrollTop - clientHeight < 140;
    };

    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => el.removeEventListener("scroll", handleScroll);
  }, [chatContainerRef]);

  // Handle auto-scroll when new messages arrive or session changes
  useEffect(() => {
    const el = chatContainerRef.current;
    if (!el) return;

    const isSessionChanged = prevActiveSessionIdRef.current !== activeSessionId;
    const isNewMessage = messages.length > prevMessagesLengthRef.current;
    const lastMsg = messages[messages.length - 1];
    const isUserSent = lastMsg && lastMsg.sender === "user";

    prevMessagesLengthRef.current = messages.length;
    prevActiveSessionIdRef.current = activeSessionId;

    // Always scroll on session switch or when user sends a message, or if user is already at the bottom
    if (isSessionChanged || isUserSent || isUserNearBottomRef.current) {
      const rafId = requestAnimationFrame(() => {
        if (!chatContainerRef.current) return;
        const target = chatContainerRef.current;
        if (isSessionChanged) {
          // Instant jump on session switch
          target.scrollTop = target.scrollHeight;
        } else {
          // Smooth scroll for new message
          target.scrollTo({
            top: target.scrollHeight,
            behavior: "smooth"
          });
        }
      });
      return () => cancelAnimationFrame(rafId);
    }
  }, [messages, activeSessionId, chatContainerRef]);

  // Scroll to bottom when face status changes (thinking loader appears) if user is at bottom
  useEffect(() => {
    const el = chatContainerRef.current;
    if (!el || !isUserNearBottomRef.current) return;

    const timer = setTimeout(() => {
      if (chatContainerRef.current && isUserNearBottomRef.current) {
        chatContainerRef.current.scrollTo({
          top: chatContainerRef.current.scrollHeight,
          behavior: "smooth"
        });
      }
    }, 40);

    return () => clearTimeout(timer);
  }, [faceStatus, chatContainerRef]);

  // When switching back to homepage, gently align to bottom if needed
  useEffect(() => {
    if (currentScreen === "homepage" && chatContainerRef.current && isUserNearBottomRef.current) {
      const rafId = requestAnimationFrame(() => {
        if (chatContainerRef.current) {
          chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
      });
      return () => cancelAnimationFrame(rafId);
    }
  }, [currentScreen, chatContainerRef]);
}
