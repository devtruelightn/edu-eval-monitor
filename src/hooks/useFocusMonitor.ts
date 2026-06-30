import { useEffect, useRef } from "react";
import { dbService, ActiveSession } from "../lib/db";

export const useFocusMonitor = (
  studentId: string | null,
  activeSession: ActiveSession | null
) => {
  // Use a ref to always get the latest state of session logs and counts without re-triggering the event listener
  const activeSessionRef = useRef<ActiveSession | null>(activeSession);

  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  useEffect(() => {
    if (!studentId) return;

    let updateTimeout: NodeJS.Timeout;

    const updateStatus = async (status: "active" | "away", eventType: "blur" | "focus") => {
      const session = activeSessionRef.current;
      if (!session) return;
      if (session.status === "offline") return;
      
      // Prevent redundant status updates
      if (session.status === status) return;

      const timestamp = new Date().toISOString();
      const newAwayCount = status === "away" ? session.awayCount + 1 : session.awayCount;
      const detailMsg =
        status === "away"
          ? `화면 이탈 감지 (탭 전환 또는 다른 창 포커스) - 누적 ${newAwayCount}회`
          : "화면 복귀 완료";

      // Build updated session object
      const updatedLogs = [
        ...session.logs,
        {
          event: eventType,
          timestamp,
          detail: detailMsg,
        },
      ];

      // Perform update
      await dbService.updateSession(studentId, {
        status,
        awayCount: newAwayCount,
        logs: updatedLogs,
      });
    };

    // Use a small debounce/delay to avoid duplicate rapid trigger issues
    const handleAway = () => {
      clearTimeout(updateTimeout);
      updateTimeout = setTimeout(() => {
        updateStatus("away", "blur");
      }, 300); // 300ms delay to ignore minor glitch blurs
    };

    const handleBack = () => {
      clearTimeout(updateTimeout);
      updateTimeout = setTimeout(() => {
        updateStatus("active", "focus");
      }, 100);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        handleAway();
      } else {
        handleBack();
      }
    };

    // Listen to focus/blur and page visibility
    window.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleAway);
    window.addEventListener("focus", handleBack);

    // Keep active session in active status when they first open/focus on page
    if (document.hasFocus() && activeSessionRef.current?.status === "away") {
      handleBack();
    }

    return () => {
      clearTimeout(updateTimeout);
      window.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleAway);
      window.removeEventListener("focus", handleBack);
    };
  }, [studentId]);
};
