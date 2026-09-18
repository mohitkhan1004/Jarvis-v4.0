import React from "react";
import { useEffect } from "react";

export function useChatScroll(
  chatContainerRef: React.RefObject<HTMLDivElement | null>,
  messages: any[],
  currentScreen: string,
  activeSessionId: string | null,
  faceStatus: string
) {
  // Smooth auto-scroll to the bottom whenever messages change
  useEffect(() => {
    const timer = setTimeout(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTo({
          top: chatContainerRef.current.scrollHeight,
          behavior: "smooth"
        });
      }
    }, 60);

    return () => clearTimeout(timer);
  }, [messages, activeSessionId]);

  // Scroll to bottom smoothly when faceStatus changes to ensure the beautiful thoughts loader is seen immediately
  useEffect(() => {
    const timer = setTimeout(() => {
      if (chatContainerRef.current) {
        chatContainerRef.current.scrollTo({
          top: chatContainerRef.current.scrollHeight,
          behavior: "smooth"
        });
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [faceStatus]);

  // Robustly handle auto-scrolling to the latest message whenever screen shifts to homepage
  useEffect(() => {
    if (currentScreen === "homepage") {
      const scrollInterval = setInterval(() => {
        if (chatContainerRef.current) {
          chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
      }, 16);

      const timeout = setTimeout(() => {
        clearInterval(scrollInterval);
        if (chatContainerRef.current) {
          chatContainerRef.current.scrollTo({
            top: chatContainerRef.current.scrollHeight,
            behavior: "smooth"
          });
        }
      }, 550);

      return () => {
        clearInterval(scrollInterval);
        clearTimeout(timeout);
      };
    }
  }, [currentScreen, messages]);
}
