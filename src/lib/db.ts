import { db, isFirebaseConfigured } from "./firebase";
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  updateDoc,
  getDocs,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";

// Types
export interface Student {
  id: string;          // Student Number / Attendance code (e.g. "30101")
  name: string;        // Student Name
  grade: number;
  classNum: number;
  number: number;
  assignedSeat: string | null; // e.g. "1-1-A", "1-1-B" (Row-Col-DeskSide)
}

export interface ActiveSession {
  id: string;          // Same as studentId
  studentId: string;
  studentName: string;
  seatId: string;      // Seating position (e.g., "1-1-A")
  status: "active" | "away" | "offline";
  awayCount: number;
  inputText: string;
  charCount: number;
  lastUpdated: string; // ISO string
  logs: Array<{
    event: "login" | "blur" | "focus" | "logout" | "offline";
    timestamp: string; // ISO string
    detail?: string;
  }>;
}

// Local mock database helpers
const LOCAL_STUDENTS_KEY = "edu_mock_students";
const LOCAL_SESSIONS_KEY = "edu_mock_sessions";
const DB_UPDATE_EVENT = "edu_mock_db_update";

// Dispatch local event for same-tab updates
const notifyLocalMockListeners = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(DB_UPDATE_EVENT));
  }
};

// Seed initial students in mock mode if empty
const initMockData = () => {
  if (typeof window === "undefined") return;
  const stored = localStorage.getItem(LOCAL_STUDENTS_KEY);
  if (!stored) {
    const defaultStudents: Student[] = [
      { id: "30101", name: "김민준", grade: 3, classNum: 1, number: 1, assignedSeat: null },
      { id: "30102", name: "이서연", grade: 3, classNum: 1, number: 2, assignedSeat: null },
      { id: "30103", name: "박지우", grade: 3, classNum: 1, number: 3, assignedSeat: null },
      { id: "30104", name: "최수빈", grade: 3, classNum: 1, number: 4, assignedSeat: null },
      { id: "30105", name: "정예준", grade: 3, classNum: 1, number: 5, assignedSeat: null },
      { id: "30106", name: "한지원", grade: 3, classNum: 1, number: 6, assignedSeat: null },
      { id: "30107", name: "강도현", grade: 3, classNum: 1, number: 7, assignedSeat: null },
      { id: "30108", name: "임윤아", grade: 3, classNum: 1, number: 8, assignedSeat: null },
    ];
    localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify(defaultStudents));
    localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify([]));
  }
};

// Firebase / Mock Database Interface
export const dbService = {
  isMock: !isFirebaseConfigured,

  // --- Students Collection ---
  subscribeStudents(callback: (students: Student[]) => void): () => void {
    if (isFirebaseConfigured && db) {
      const colRef = collection(db, "students");
      return onSnapshot(colRef, (snapshot) => {
        const students: Student[] = [];
        snapshot.forEach((doc) => {
          students.push({ id: doc.id, ...doc.data() } as Student);
        });
        callback(students.sort((a, b) => a.id.localeCompare(b.id)));
      }, (error) => {
        console.error("Firestore student subscription failed:", error);
      });
    } else {
      initMockData();
      const loadLocal = () => {
        const data = localStorage.getItem(LOCAL_STUDENTS_KEY);
        const list = data ? JSON.parse(data) : [];
        callback((list as Student[]).sort((a, b) => a.id.localeCompare(b.id)));
      };
      
      loadLocal();
      if (typeof window !== "undefined") {
        const handler = () => loadLocal();
        window.addEventListener(DB_UPDATE_EVENT, handler);
        window.addEventListener("storage", handler);
        return () => {
          window.removeEventListener(DB_UPDATE_EVENT, handler);
          window.removeEventListener("storage", handler);
        };
      }
      return () => {};
    }
  },

  async saveStudent(student: Student): Promise<void> {
    if (isFirebaseConfigured && db) {
      const docRef = doc(db, "students", student.id);
      await setDoc(docRef, student, { merge: true });
    } else {
      const listStr = localStorage.getItem(LOCAL_STUDENTS_KEY);
      const list: Student[] = listStr ? JSON.parse(listStr) : [];
      const index = list.findIndex((s) => s.id === student.id);
      if (index >= 0) {
        list[index] = { ...list[index], ...student };
      } else {
        list.push(student);
      }
      localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify(list));
      notifyLocalMockListeners();
    }
  },

  async deleteStudent(studentId: string): Promise<void> {
    if (isFirebaseConfigured && db) {
      const docRef = doc(db, "students", studentId);
      await deleteDoc(docRef);
    } else {
      const listStr = localStorage.getItem(LOCAL_STUDENTS_KEY);
      let list: Student[] = listStr ? JSON.parse(listStr) : [];
      list = list.filter((s) => s.id !== studentId);
      localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify(list));
      notifyLocalMockListeners();
    }
  },

  // --- Sessions Collection ---
  subscribeSessions(callback: (sessions: ActiveSession[]) => void): () => void {
    if (isFirebaseConfigured && db) {
      const colRef = collection(db, "sessions");
      return onSnapshot(colRef, (snapshot) => {
        const sessions: ActiveSession[] = [];
        snapshot.forEach((doc) => {
          sessions.push({ id: doc.id, ...doc.data() } as ActiveSession);
        });
        callback(sessions);
      }, (error) => {
        console.error("Firestore session subscription failed:", error);
      });
    } else {
      initMockData();
      const loadLocal = () => {
        const data = localStorage.getItem(LOCAL_SESSIONS_KEY);
        callback(data ? JSON.parse(data) : []);
      };

      loadLocal();
      if (typeof window !== "undefined") {
        const handler = () => loadLocal();
        window.addEventListener(DB_UPDATE_EVENT, handler);
        window.addEventListener("storage", handler);
        return () => {
          window.removeEventListener(DB_UPDATE_EVENT, handler);
          window.removeEventListener("storage", handler);
        };
      }
      return () => {};
    }
  },

  async updateSession(sessionId: string, data: Partial<ActiveSession>): Promise<void> {
    const timestampStr = new Date().toISOString();
    
    if (isFirebaseConfigured && db) {
      const docRef = doc(db, "sessions", sessionId);
      const updateData = {
        ...data,
        lastUpdated: serverTimestamp(),
      };
      
      // If we are modifying logs, Firestore needs arrayUnion or similar, 
      // but for simplicity we will fetch and append or pass the pre-appended list.
      // We will structure standard updates to pass full array updates.
      await setDoc(docRef, updateData, { merge: true });
    } else {
      const listStr = localStorage.getItem(LOCAL_SESSIONS_KEY);
      const list: ActiveSession[] = listStr ? JSON.parse(listStr) : [];
      const index = list.findIndex((s) => s.id === sessionId);
      
      if (index >= 0) {
        // Appending logs specifically
        let newLogs = list[index].logs;
        if (data.logs) {
          // If we pass logs, we can just replace or append
          newLogs = data.logs;
        }
        
        list[index] = {
          ...list[index],
          ...data,
          logs: newLogs,
          lastUpdated: timestampStr,
        };
      } else {
        // Create new session
        const newSession: ActiveSession = {
          id: sessionId,
          studentId: data.studentId || "",
          studentName: data.studentName || "",
          seatId: data.seatId || "",
          status: data.status || "offline",
          awayCount: data.awayCount || 0,
          inputText: data.inputText || "",
          charCount: data.charCount || 0,
          lastUpdated: timestampStr,
          logs: data.logs || [],
        };
        list.push(newSession);
      }
      
      localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(list));
      notifyLocalMockListeners();
    }
  },

  async clearAllSessions(): Promise<void> {
    if (isFirebaseConfigured && db) {
      try {
        const colRef = collection(db, "sessions");
        const querySnapshot = await getDocs(colRef);
        const batch = writeBatch(db);
        querySnapshot.forEach((doc) => {
          // Instead of hard deleting, we set all logged-in sessions to offline
          batch.update(doc.ref, {
            status: "offline",
            lastUpdated: serverTimestamp(),
          });
        });
        await batch.commit();
      } catch (error) {
        console.error("Failed to reset sessions in Firestore:", error);
      }
    } else {
      localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify([]));
      notifyLocalMockListeners();
    }
  },
  
  async deleteSession(sessionId: string): Promise<void> {
    if (isFirebaseConfigured && db) {
      const docRef = doc(db, "sessions", sessionId);
      await deleteDoc(docRef);
    } else {
      const listStr = localStorage.getItem(LOCAL_SESSIONS_KEY);
      let list: ActiveSession[] = listStr ? JSON.parse(listStr) : [];
      list = list.filter((s) => s.id !== sessionId);
      localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(list));
      notifyLocalMockListeners();
    }
  }
};
