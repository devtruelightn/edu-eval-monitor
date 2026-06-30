"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { dbService, Student, ActiveSession } from "../lib/db";

interface AuthContextType {
  student: Student | null;
  seatId: string | null;
  activeSession: ActiveSession | null;
  isAdmin: boolean;
  loading: boolean;
  loginStudent: (studentId: string, seatId: string) => Promise<{ success: boolean; error?: string }>;
  logoutStudent: () => Promise<void>;
  loginAdmin: (password: string) => boolean;
  logoutAdmin: () => void;
  refreshSession: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [student, setStudent] = useState<Student | null>(null);
  const [seatId, setSeatId] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  // Load auth state from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;

    const savedStudentId = localStorage.getItem("edu_student_id");
    const savedSeatId = localStorage.getItem("edu_student_seat");
    const savedIsAdmin = localStorage.getItem("edu_admin_auth") === "true";

    setIsAdmin(savedIsAdmin);

    if (savedStudentId && savedSeatId) {
      setSeatId(savedSeatId);
      // Fetch student details
      const unsubscribe = dbService.subscribeStudents((students) => {
        const found = students.find((s) => s.id === savedStudentId);
        if (found) {
          setStudent(found);
        } else {
          // If student not found, log out
          localStorage.removeItem("edu_student_id");
          localStorage.removeItem("edu_student_seat");
          setStudent(null);
          setSeatId(null);
        }
        setLoading(false);
      });
      return () => unsubscribe();
    } else {
      setLoading(false);
    }
  }, []);

  // Sync session state from DB when student & seat are loaded
  useEffect(() => {
    if (!student || !seatId) {
      setActiveSession(null);
      return;
    }

    const unsubscribe = dbService.subscribeSessions((sessions) => {
      const session = sessions.find((s) => s.id === student.id);
      if (session) {
        setActiveSession(session);
      }
    });

    return () => unsubscribe();
  }, [student, seatId]);

  const loginStudent = async (studentId: string, selectedSeatId: string) => {
    try {
      // 1. Fetch current student list to check if student exists
      return new Promise<{ success: boolean; error?: string }>((resolve) => {
        const studentSub = { unsubscribe: null as (() => void) | null };
        studentSub.unsubscribe = dbService.subscribeStudents(async (students) => {
          if (studentSub.unsubscribe !== null) {
            studentSub.unsubscribe();
          } else {
            setTimeout(() => studentSub.unsubscribe?.(), 0);
          }
          
          const foundStudent = students.find((s) => s.id === studentId);
          
          if (!foundStudent) {
            resolve({ success: false, error: "등록되지 않은 학번입니다. 선생님께 문의하세요." });
            return;
          }

          // 2. Fetch sessions to check if seat is already taken by someone else (active)
          const sessionSub = { unsubscribe: null as (() => void) | null };
          sessionSub.unsubscribe = dbService.subscribeSessions(async (sessions) => {
            if (sessionSub.unsubscribe !== null) {
              sessionSub.unsubscribe();
            } else {
              setTimeout(() => sessionSub.unsubscribe?.(), 0);
            }
            
            const isSeatTaken = sessions.some(
              (s) => s.seatId === selectedSeatId && s.status === "active" && s.id !== studentId
            );

            if (isSeatTaken) {
              resolve({
                success: false,
                error: "해당 자리는 이미 다른 학생이 로그인하여 사용 중입니다.",
              });
              return;
            }

            // 3. Find if student already has a session (maybe disconnected)
            const existingSession = sessions.find((s) => s.id === studentId);
            const timestamp = new Date().toISOString();
            
            const newSessionData: Partial<ActiveSession> = {
              studentId: foundStudent.id,
              studentName: foundStudent.name,
              seatId: selectedSeatId,
              status: "active",
              awayCount: existingSession ? existingSession.awayCount : 0,
              inputText: existingSession ? existingSession.inputText : "",
              charCount: existingSession ? existingSession.charCount : 0,
              logs: [
                ...(existingSession ? existingSession.logs : []),
                {
                  event: "login",
                  timestamp,
                  detail: `${selectedSeatId} 좌석에서 로그인`,
                },
              ],
            };

            await dbService.updateSession(studentId, newSessionData);
            
            // 4. Update student's assigned seat in students list
            await dbService.saveStudent({
              ...foundStudent,
              assignedSeat: selectedSeatId,
            });

            // 5. Update local state & localStorage
            localStorage.setItem("edu_student_id", studentId);
            localStorage.setItem("edu_student_seat", selectedSeatId);
            setStudent(foundStudent);
            setSeatId(selectedSeatId);
            
            resolve({ success: true });
          });
        });
      });
    } catch (e: any) {
      return { success: false, error: e.message || "로그인 중 에러가 발생했습니다." };
    }
  };

  const logoutStudent = async () => {
    if (!student) return;

    try {
      const timestamp = new Date().toISOString();
      const currentLogs = activeSession ? activeSession.logs : [];
      
      // Update session status to offline in database
      await dbService.updateSession(student.id, {
        status: "offline",
        logs: [
          ...currentLogs,
          {
            event: "logout",
            timestamp,
            detail: "학생 로그아웃 완료",
          },
        ],
      });

      // Clear student's assigned seat in student database
      await dbService.saveStudent({
        ...student,
        assignedSeat: null,
      });

      // Clear local states
      localStorage.removeItem("edu_student_id");
      localStorage.removeItem("edu_student_seat");
      setStudent(null);
      setSeatId(null);
      setActiveSession(null);
    } catch (error) {
      console.error("Logout student error:", error);
    }
  };

  const loginAdmin = (password: string) => {
    const adminPassword = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || "admin1234";
    if (password === adminPassword) {
      localStorage.setItem("edu_admin_auth", "true");
      setIsAdmin(true);
      return true;
    }
    return false;
  };

  const logoutAdmin = () => {
    localStorage.removeItem("edu_admin_auth");
    setIsAdmin(false);
  };

  const refreshSession = () => {
    if (student) {
      // Re-trigger useEffect
      const savedStudentId = student.id;
      setStudent(null);
      setTimeout(() => {
        dbService.subscribeStudents((students) => {
          const found = students.find((s) => s.id === savedStudentId);
          if (found) setStudent(found);
        });
      }, 50);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        student,
        seatId,
        activeSession,
        isAdmin,
        loading,
        loginStudent,
        logoutStudent,
        loginAdmin,
        logoutAdmin,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
