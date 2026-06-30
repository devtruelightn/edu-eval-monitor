"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { dbService, Student, ActiveSession } from "@/lib/db";
import {
  Users,
  Activity,
  AlertOctagon,
  LogOut,
  Settings,
  FileText,
  Shield,
  Armchair,
  RefreshCw,
  Eye,
  Trash2,
  ListRestart
} from "lucide-react";
import Link from "next/link";

export default function AdminDashboardPage() {
  const router = useRouter();
  const { isAdmin, logoutAdmin, loading } = useAuth();

  const [students, setStudents] = useState<Student[]>([]);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [selectedStudentForModal, setSelectedStudentForModal] = useState<ActiveSession | null>(null);
  const [feedLogs, setFeedLogs] = useState<Array<{
    studentName: string;
    studentId: string;
    seatId: string;
    event: string;
    timestamp: string;
    detail?: string;
  }>>([]);

  // Redirect if not admin
  useEffect(() => {
    if (!loading && !isAdmin) {
      router.push("/admin/login");
    }
  }, [isAdmin, loading, router]);

  // Subscribe to students and sessions
  useEffect(() => {
    if (!isAdmin) return;

    const unsubStudents = dbService.subscribeStudents((data) => {
      setStudents(data);
    });

    const unsubSessions = dbService.subscribeSessions((data) => {
      setSessions(data);
    });

    return () => {
      unsubStudents();
      unsubSessions();
    };
  }, [isAdmin]);

  // Build a global real-time event feed by merging and sorting logs
  useEffect(() => {
    if (sessions.length === 0) return;

    const allLogs: typeof feedLogs = [];
    sessions.forEach((session) => {
      if (session.logs && Array.isArray(session.logs)) {
        session.logs.forEach((log) => {
          allLogs.push({
            studentName: session.studentName,
            studentId: session.studentId,
            seatId: session.seatId,
            event: log.event,
            timestamp: log.timestamp,
            detail: log.detail,
          });
        });
      }
    });

    // Sort descending by timestamp
    allLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    setFeedLogs(allLogs.slice(0, 10)); // Keep latest 10 logs
  }, [sessions]);

  // Statistics
  const activeCount = sessions.filter((s) => s.status === "active").length;
  const awayCount = sessions.filter((s) => s.status === "away").length;
  const onlineCount = sessions.filter((s) => s.status !== "offline").length;
  const totalStudents = students.length;

  // Seating grid configuration
  const rows = [1, 2, 3];
  const cols = [1, 2, 3, 4];
  const deskSides: ("A" | "B")[] = ["A", "B"];

  const getSeatSession = (seatKey: string) => {
    return sessions.find((s) => s.seatId === seatKey && s.status !== "offline");
  };

  const handleForceLogout = async (studentId: string, name: string) => {
    if (!confirm(`${name} 학생의 세션을 수동으로 강제 로그아웃 시키겠습니까?\n작성 중이던 내용은 보존됩니다.`)) {
      return;
    }

    try {
      const session = sessions.find((s) => s.id === studentId);
      const currentLogs = session ? session.logs : [];
      
      // Update session in DB
      await dbService.updateSession(studentId, {
        status: "offline",
        logs: [
          ...currentLogs,
          {
            event: "logout",
            timestamp: new Date().toISOString(),
            detail: "감독 교사에 의해 강제 로그아웃됨",
          },
        ],
      });

      // Clear student's assigned seat in students DB
      const studentObj = students.find((s) => s.id === studentId);
      if (studentObj) {
        await dbService.saveStudent({
          ...studentObj,
          assignedSeat: null,
        });
      }
    } catch (err) {
      console.error("Force logout error:", err);
    }
  };

  const handleResetAllSessions = async () => {
    if (
      !confirm(
        "모든 활성 학생 세션을 정상 종료(로그아웃) 처리하시겠습니까?\n현재 로그인한 모든 학생이 로그아웃 되며 좌석 배치가 초기화됩니다."
      )
    ) {
      return;
    }

    try {
      // 1. Mark all sessions offline
      await dbService.clearAllSessions();
      
      // 2. Unassign seats for all students in parallel
      const promises = students
        .filter((s) => s.assignedSeat !== null)
        .map((s) => dbService.saveStudent({ ...s, assignedSeat: null }));
      
      await Promise.all(promises);
      alert("모든 학생 세션 및 좌석이 성공적으로 리셋되었습니다.");
    } catch (error) {
      console.error("Reset all sessions error:", error);
    }
  };

  const formatLogTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString("ko-KR", {
        hour12: false,
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
    } catch (e) {
      return "";
    }
  };

  if (loading || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
          <p className="text-lg font-medium text-slate-400">교사용 관제 보드 접근 중...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100 font-sans">
      {/* Navigation Header */}
      <nav className="border-b border-slate-800 bg-slate-900/60 py-4 px-6 sticky top-0 z-10 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg bg-indigo-500/10 p-2 text-indigo-400 ring-1 ring-indigo-500/20">
              <Shield className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg text-white">수행평가 감독 관제 보드</h1>
              <p className="text-xs text-slate-400">실시간 화면 모니터링 및 세션 제어 콘솔</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/dashboard"
              className="rounded-lg bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-indigo-500/10"
            >
              자리 배치 모니터링
            </Link>
            <Link
              href="/admin/submissions"
              className="rounded-lg border border-slate-800 bg-slate-900/40 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              답안 실시간 확인
            </Link>
            <Link
              href="/admin/students"
              className="rounded-lg border border-slate-800 bg-slate-900/40 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              학생 학적 관리
            </Link>
            <button
              onClick={logoutAdmin}
              className="ml-2 flex items-center gap-1 rounded-lg border border-red-500/25 bg-red-950/20 px-3 py-2 text-xs font-semibold text-red-400 hover:bg-red-950/40 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              로그아웃
            </button>
          </div>
        </div>
      </nav>

      {/* Main Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        
        {/* Real-time Ticker stats */}
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
          <div className="rounded-xl border border-slate-850 bg-slate-900/25 p-4 flex items-center gap-3">
            <div className="rounded-lg bg-slate-800 p-2.5 text-slate-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">등록 인원</p>
              <h3 className="text-xl font-extrabold text-white mt-0.5">{totalStudents}명</h3>
            </div>
          </div>

          <div className="rounded-xl border border-slate-850 bg-slate-900/25 p-4 flex items-center gap-3">
            <div className="rounded-lg bg-indigo-500/10 p-2.5 text-indigo-400">
              <Activity className="h-5 w-5 animate-pulse" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-450">온라인</p>
              <h3 className="text-xl font-extrabold text-indigo-400 mt-0.5">{onlineCount}명</h3>
            </div>
          </div>

          <div className="rounded-xl border border-slate-850 bg-slate-900/25 p-4 flex items-center gap-3">
            <div className="rounded-lg bg-emerald-555/10 p-2.5 text-emerald-400">
              <span className="relative flex h-5.5 w-5.5 items-center justify-center">
                <span className="animate-ping absolute inline-flex h-3 w-3 rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">입력 중 (Active)</p>
              <h3 className="text-xl font-extrabold text-emerald-400 mt-0.5">{activeCount}명</h3>
            </div>
          </div>

          <div className="rounded-xl border border-slate-850 bg-slate-900/25 p-4 flex items-center gap-3">
            <div className="rounded-lg bg-red-500/10 p-2.5 text-red-400">
              <AlertOctagon className={`h-5 w-5 ${awayCount > 0 ? "animate-bounce" : ""}`} />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">이탈함 (Away)</p>
              <h3 className="text-xl font-extrabold text-red-455 mt-0.5">{awayCount}명</h3>
            </div>
          </div>

          <div className="col-span-2 sm:col-span-4 lg:col-span-1 rounded-xl border border-slate-850 bg-slate-900/20 p-3.5 flex items-center justify-between">
            <div className="text-xs text-slate-400">
              <span className="font-bold text-slate-300 block mb-0.5">일괄 제어 콘솔</span>
              평가 종료 시 학생을 모두 로그아웃합니다.
            </div>
            <button
              onClick={handleResetAllSessions}
              className="flex items-center gap-1 rounded bg-red-950/40 border border-red-950 hover:bg-red-900/40 text-red-450 px-2.5 py-1.5 text-xs font-bold transition"
            >
              <ListRestart className="h-3.5 w-3.5" />
              전체 리셋
            </button>
          </div>
        </section>

        {/* Dashboard Grid and Log Ticker */}
        <div className="flex flex-col gap-6 lg:flex-row">
          
          {/* Seating Layout Column */}
          <div className="flex-1 rounded-xl border border-slate-850 bg-slate-900/10 p-5 sm:p-6 shadow-xl backdrop-blur-md flex flex-col">
            <div className="flex flex-wrap items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Armchair className="h-5 w-5 text-indigo-400" />
                  교실 실시간 모니터링 배치도 (3x4 복도식 배치)
                </h3>
                <p className="text-xs text-slate-400">각 학생 좌석의 실시간 상태 및 작성 통계</p>
              </div>
              
              {/* Legends */}
              <div className="flex flex-wrap gap-3.5 text-xs mt-2 sm:mt-0">
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping"></span>
                  <span className="text-slate-400">입력 중 (Active)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-red-500 animate-bounce"></span>
                  <span className="text-slate-400">화면 이탈 (Away)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-slate-650"></span>
                  <span className="text-slate-400">오프라인</span>
                </div>
              </div>
            </div>

            {/* Board representation */}
            <div className="my-5 mx-auto w-1/2 rounded-md border border-slate-850 bg-slate-950 py-1.5 text-center text-xs font-semibold tracking-widest text-slate-500 shadow-inner">
              [ 교 탁 / 칠 판 ] (FRONT)
            </div>

            {/* Seating Arranged 3x4 double desks */}
            <div className="flex-1 grid grid-rows-3 gap-y-5 justify-center items-center py-4 overflow-x-auto">
              {rows.map((row) => (
                <div key={row} className="flex gap-x-5 sm:gap-x-7 min-w-max">
                  {cols.map((col) => {
                    const deskId = `${row}-${col}`;
                    return (
                      <div
                        key={deskId}
                        className="flex flex-col p-2 rounded-xl border border-slate-850 bg-slate-900/60 shadow-lg ring-1 ring-slate-850/40 w-44"
                      >
                        {/* Desk Label */}
                        <div className="text-[10px] text-slate-500 text-center font-bold mb-1.5">
                          {row}-{col} 분단 책상
                        </div>
                        {/* Left & Right Seats */}
                        <div className="flex gap-2">
                          {deskSides.map((side) => {
                            const seatKey = `${row}-${col}-${side}`;
                            const session = getSeatSession(seatKey);

                            return (
                              <div
                                key={seatKey}
                                className={`flex-1 flex flex-col items-center justify-between p-2 rounded-lg border text-center relative group min-h-[96px] ${
                                  session
                                    ? session.status === "away"
                                      ? "bg-red-950/20 border-red-500/50 text-red-300"
                                      : "bg-emerald-950/15 border-emerald-500/30 text-slate-200"
                                    : "bg-slate-950/40 border-slate-850 text-slate-500"
                                }`}
                              >
                                {/* Seat label & Live indicator */}
                                <div className="w-full flex items-center justify-between">
                                  <span className="text-[9px] font-bold text-slate-400">
                                    {side === "A" ? "좌" : "우"}석
                                  </span>
                                  {session && (
                                    <span className="relative flex h-2 w-2">
                                      <span
                                        className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                                          session.status === "away" ? "bg-red-500" : "bg-emerald-400"
                                        }`}
                                      ></span>
                                      <span
                                        className={`relative inline-flex rounded-full h-2 w-2 ${
                                          session.status === "away" ? "bg-red-500" : "bg-emerald-500"
                                        }`}
                                      ></span>
                                    </span>
                                  )}
                                </div>

                                {/* Student Info */}
                                <div className="my-1.5 w-full">
                                  {session ? (
                                    <>
                                      <p className="text-[11px] font-extrabold truncate text-white">
                                        {session.studentName}
                                      </p>
                                      <p className="text-[9px] font-mono text-slate-450 truncate">
                                        {session.studentId}
                                      </p>
                                    </>
                                  ) : (
                                    <p className="text-[10px] text-slate-600 font-semibold py-1.5">
                                      (빈 자리)
                                    </p>
                                  )}
                                </div>

                                {/* Stats/Logs or Hover overlay */}
                                {session ? (
                                  <div className="w-full space-y-0.5">
                                    <p className="text-[9px] font-semibold text-slate-400 bg-slate-900/60 py-0.5 rounded">
                                      글자: <span className="text-emerald-400">{session.charCount}자</span>
                                    </p>
                                    {session.awayCount > 0 ? (
                                      <p className="text-[9px] font-bold text-red-400 animate-pulse bg-red-950/40 rounded py-0.5">
                                        이탈: {session.awayCount}회
                                      </p>
                                    ) : (
                                      <p className="text-[8px] text-slate-500 py-0.5">이탈 없음</p>
                                    )}
                                  </div>
                                ) : (
                                  <div className="text-[8px] text-slate-700 italic">offline</div>
                                )}

                                {/* Hover Control Actions Overlay */}
                                {session && (
                                  <div className="absolute inset-0 bg-slate-950/90 rounded-lg flex flex-col items-center justify-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                    <Link
                                      href={`/admin/submissions?search=${session.studentId}`}
                                      className="flex items-center gap-1 text-[9px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-1 rounded shadow"
                                    >
                                      <Eye className="h-3 w-3" />
                                      실시간보기
                                    </Link>
                                    <button
                                      onClick={() => handleForceLogout(session.studentId, session.studentName)}
                                      className="flex items-center gap-1 text-[9px] font-bold bg-red-950 text-red-400 border border-red-500/20 hover:bg-red-900/20 px-2 py-1 rounded"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                      강제종료
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Back of room */}
            <div className="mt-4 text-center text-[10px] font-semibold tracking-widest text-slate-600">
              (교실 뒤편)
            </div>
          </div>

          {/* Real-time Ticker Logs Feed */}
          <div className="lg:w-80 rounded-xl border border-slate-850 bg-slate-900/10 p-5 shadow-xl backdrop-blur-md flex flex-col min-h-[400px]">
            <h3 className="text-sm font-extrabold text-white border-b border-slate-800 pb-3 flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              실시간 상태 변동 알림
            </h3>
            
            {/* Logs List */}
            <div className="flex-1 overflow-y-auto mt-4 space-y-3 max-h-[450px] pr-1">
              {feedLogs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-650 py-12">
                  <RefreshCw className="h-6 w-6 mb-2 animate-spin text-slate-700" />
                  기록된 동작이 없습니다.
                  <span className="block mt-1">학생이 로그인하면 기록이 시작됩니다.</span>
                </div>
              ) : (
                feedLogs.map((log, idx) => {
                  const isAway = log.event === "blur";
                  const isLogin = log.event === "login";
                  const isLogout = log.event === "logout" || log.event === "offline";

                  let badgeColor = "bg-slate-800 text-slate-400";
                  if (isAway) badgeColor = "bg-red-950/40 text-red-450 border border-red-500/20";
                  if (isLogin) badgeColor = "bg-emerald-950/40 text-emerald-400 border border-emerald-500/15";
                  if (isLogout) badgeColor = "bg-orange-950/20 text-orange-450";

                  return (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-lg border text-xs transition duration-150 ${
                        isAway ? "border-red-500/10 bg-red-950/5" : "border-slate-850 bg-slate-900/20"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-slate-300">
                          {log.studentName} ({log.seatId.split("-")[0]}열 {log.seatId.split("-")[1]}분단)
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {formatLogTime(log.timestamp)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${badgeColor}`}>
                          {isAway ? "이탈" : isLogin ? "로그인" : isLogout ? "종료" : log.event}
                        </span>
                        <span className="text-[10px] text-slate-400 text-right max-w-[140px] truncate">
                          {log.detail || ""}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 px-6 text-center text-xs text-slate-500 mt-auto">
        <p>© 2026 고등학교 수행평가 모니터링 시스템 • 관리자 전용 콘솔</p>
      </footer>
    </div>
  );
}
