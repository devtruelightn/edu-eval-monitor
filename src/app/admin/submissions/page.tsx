"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { dbService, Student, ActiveSession } from "@/lib/db";
import {
  Search,
  FileText,
  Clock,
  AlertTriangle,
  Copy,
  Download,
  Trash2,
  Users,
  Shield,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle,
  HelpCircle
} from "lucide-react";
import Link from "next/link";

function SubmissionsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAdmin, loading } = useAuth();

  const [students, setStudents] = useState<Student[]>([]);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Redirect if not admin
  useEffect(() => {
    if (!loading && !isAdmin) {
      router.push("/admin/login");
    }
  }, [isAdmin, loading, router]);

  // Subscribe to data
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

  // Handle URL query parameters for search/pre-selection
  useEffect(() => {
    const searchVal = searchParams.get("search");
    if (searchVal) {
      setSearchTerm(searchVal);
      setSelectedStudentId(searchVal);
    } else if (students.length > 0 && !selectedStudentId) {
      // Default select the first student if nothing selected
      setSelectedStudentId(students[0].id);
    }
  }, [searchParams, students, selectedStudentId]);

  // Merge students and their active sessions for presentation
  const studentDataList = students.map((std) => {
    const session = sessions.find((s) => s.id === std.id);
    return {
      student: std,
      session: session || null,
    };
  });

  // Filter students based on search query
  const filteredData = studentDataList.filter((item) => {
    const query = searchTerm.toLowerCase();
    return (
      item.student.name.toLowerCase().includes(query) ||
      item.student.id.toLowerCase().includes(query) ||
      (item.session?.seatId && item.session.seatId.toLowerCase().includes(query))
    );
  });

  // Selected student details
  const selectedItem = studentDataList.find((item) => item.student.id === selectedStudentId);

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadText = (studentName: string, studentId: string, text: string) => {
    const element = document.createElement("a");
    const file = new Blob([text], { type: "text/plain;charset=utf-8" });
    element.href = URL.createObjectURL(file);
    element.download = `${studentId}_${studentName}_수행평가답안.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleForceLogout = async (studentId: string, name: string) => {
    if (!confirm(`${name} 학생의 세션을 강제 로그아웃 하겠습니까?`)) return;
    try {
      const session = sessions.find((s) => s.id === studentId);
      const currentLogs = session ? session.logs : [];
      await dbService.updateSession(studentId, {
        status: "offline",
        logs: [
          ...currentLogs,
          {
            event: "logout",
            timestamp: new Date().toISOString(),
            detail: "감독 교사에 의해 강제 로그아웃됨 (답안 확인 화면)",
          },
        ],
      });
      const studentObj = students.find((s) => s.id === studentId);
      if (studentObj) {
        await dbService.saveStudent({ ...studentObj, assignedSeat: null });
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearSessionText = async (studentId: string, name: string) => {
    if (
      !confirm(
        `🚨 경고: ${name} 학생이 작성한 수행평가 답안 텍스트를 완전히 삭제(초기화)하시겠습니까?\n이 작업은 되돌릴 수 없습니다.`
      )
    ) {
      return;
    }
    try {
      await dbService.updateSession(studentId, {
        inputText: "",
        charCount: 0,
      });
    } catch (e) {
      console.error(e);
    }
  };

  const formatDateTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return `${date.toLocaleDateString("ko-KR")} ${date.toLocaleTimeString("ko-KR", {
        hour12: false,
      })}`;
    } catch (e) {
      return "";
    }
  };

  const getSeatLabel = (seatId: string | null) => {
    if (!seatId) return "";
    const parts = seatId.split("-");
    return `${parts[0]}열 ${parts[1]}분단 ${parts[2] === "A" ? "좌" : "우"}`;
  };

  if (loading || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
          <p className="text-lg font-medium text-slate-400">보안 인증 및 정보 로딩 중...</p>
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
              className="rounded-lg border border-slate-800 bg-slate-900/40 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              자리 배치 모니터링
            </Link>
            <Link
              href="/admin/submissions"
              className="rounded-lg bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-indigo-500/10"
            >
              답안 실시간 확인
            </Link>
            <Link
              href="/admin/students"
              className="rounded-lg border border-slate-800 bg-slate-900/40 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              학생 학적 관리
            </Link>
          </div>
        </div>
      </nav>

      {/* Main split-pane content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 flex flex-col lg:flex-row gap-6">
        
        {/* Left Panel: Student Selection List */}
        <div className="lg:w-80 flex flex-col rounded-xl border border-slate-850 bg-slate-900/20 shadow-xl overflow-hidden min-h-[350px]">
          {/* List Search Header */}
          <div className="p-4 border-b border-slate-800 bg-slate-900/50">
            <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
              <Users className="h-4.5 w-4.5 text-indigo-400" />
              학생 답안 리스트 ({filteredData.length}명)
            </h3>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                placeholder="학번, 이름, 좌석 검색..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-700 bg-slate-950/75 py-2 pl-9 pr-3 text-white placeholder-slate-500 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
              />
            </div>
          </div>

          {/* Scrollable list */}
          <div className="flex-1 overflow-y-auto max-h-[500px] lg:max-h-[600px] divide-y divide-slate-850 p-2 space-y-1">
            {filteredData.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs">
                검색 조건에 맞는 학생이 없습니다.
              </div>
            ) : (
              filteredData.map(({ student: std, session: sess }) => {
                const isSelected = selectedStudentId === std.id;
                const isOnline = sess && sess.status !== "offline";
                const isAway = sess && sess.status === "away";
                
                return (
                  <button
                    key={std.id}
                    onClick={() => setSelectedStudentId(std.id)}
                    className={`w-full text-left p-3 rounded-lg flex items-center justify-between transition border ${
                      isSelected
                        ? "bg-indigo-600/20 border-indigo-500 text-white"
                        : "bg-slate-900/20 border-transparent hover:bg-slate-800/40 text-slate-450 hover:text-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-sm">{std.name}</span>
                        <span className="text-[10px] text-slate-450 font-mono">({std.id})</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
                        <span>{std.grade}학년 {std.classNum}반</span>
                        {sess?.seatId && (
                          <span className="text-indigo-400 font-semibold bg-slate-950/50 px-1.5 py-0.5 rounded">
                            {sess.seatId.split("-")[0]}-{sess.seatId.split("-")[1]} {sess.seatId.split("-")[2]}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Progress details */}
                    <div className="text-right flex flex-col items-end gap-1">
                      {isOnline ? (
                        isAway ? (
                          <span className="h-2 w-2 rounded-full bg-red-500 animate-ping"></span>
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        )
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-slate-700"></span>
                      )}

                      <span className="text-[10px] font-mono font-bold text-slate-300">
                        {sess ? `${sess.charCount}자` : "0자"}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Panel: Live Text Editor / Logger Reader View */}
        <div className="flex-1 flex flex-col gap-6">
          {selectedItem ? (
            <>
              {/* Selected Student info header */}
              <div className="rounded-xl border border-slate-850 bg-slate-900/35 p-5 shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-indigo-500/10 p-2.5 text-indigo-400 font-extrabold text-sm ring-1 ring-indigo-500/20">
                    {selectedItem.student.id}
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                      {selectedItem.student.name} 학생
                      {selectedItem.session && selectedItem.session.status !== "offline" && (
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold animate-pulse ${
                          selectedItem.session.status === "away"
                            ? "bg-red-950/60 text-red-400 border border-red-500/20"
                            : "bg-emerald-950/40 text-emerald-450 border border-emerald-500/20"
                        }`}>
                          {selectedItem.session.status === "away" ? "이탈 상태" : "연결 중"}
                        </span>
                      )}
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      {selectedItem.student.grade}학년 {selectedItem.student.classNum}반 {selectedItem.student.number}번 • 
                      좌석: <span className="text-indigo-400 font-semibold">{getSeatLabel(selectedItem.session?.seatId || null) || "로그인 미수행"}</span>
                    </p>
                  </div>
                </div>

                {/* Control Actions */}
                {selectedItem.session && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleForceLogout(selectedItem.student.id, selectedItem.student.name)}
                      className="flex items-center gap-1 bg-red-950/30 text-red-400 border border-red-500/25 hover:bg-red-950/50 rounded-lg px-3 py-2 text-xs font-semibold transition"
                    >
                      강제 로그아웃
                    </button>
                    <button
                      onClick={() => handleClearSessionText(selectedItem.student.id, selectedItem.student.name)}
                      className="flex items-center gap-1 bg-slate-900 text-slate-400 hover:bg-slate-800 border border-slate-800 rounded-lg px-3 py-2 text-xs font-semibold transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      답안 삭제
                    </button>
                  </div>
                )}
              </div>

              {/* Grid: Editor panel & Logs panel */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                
                {/* Answer Viewer (Colspan 2) */}
                <div className="xl:col-span-2 rounded-xl border border-slate-850 bg-slate-900/10 p-5 shadow-lg flex flex-col min-h-[350px]">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3.5 mb-4">
                    <h3 className="font-extrabold text-white text-sm flex items-center gap-2">
                      <BookOpen className="h-4.5 w-4.5 text-indigo-400" />
                      작성 답안 실시간 화면 (수정 불가)
                    </h3>
                    
                    <div className="flex items-center gap-2">
                      <button
                        disabled={!selectedItem.session?.inputText}
                        onClick={() => handleCopyText(selectedItem.session?.inputText || "")}
                        className="flex items-center gap-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        {copied ? "복사 완료!" : "텍스트 복사"}
                      </button>
                      <button
                        disabled={!selectedItem.session?.inputText}
                        onClick={() =>
                          handleDownloadText(
                            selectedItem.student.name,
                            selectedItem.student.id,
                            selectedItem.session?.inputText || ""
                          )
                        }
                        className="flex items-center gap-1 rounded bg-indigo-650 hover:bg-indigo-600 text-white px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" />
                        다운로드
                      </button>
                    </div>
                  </div>

                  {/* Document Content View */}
                  <div className="flex-1 w-full bg-slate-950 border border-slate-850 rounded-lg p-5 font-mono text-sm leading-relaxed text-slate-350 min-h-[250px] overflow-y-auto whitespace-pre-wrap">
                    {selectedItem.session?.inputText ? (
                      selectedItem.session.inputText
                    ) : (
                      <span className="text-slate-600 italic">
                        학생이 작성 중이 아니거나 입력된 답안 내용이 없습니다.
                      </span>
                    )}
                  </div>

                  {/* Character/Word progress */}
                  <div className="mt-3.5 flex items-center justify-between text-xs text-slate-500">
                    <div className="flex gap-4">
                      <span>공백 포함: <strong className="text-slate-300">{selectedItem.session?.charCount || 0}자</strong></span>
                      <span>공백 제외: <strong className="text-slate-300">{selectedItem.session?.inputText.replace(/\s/g, "").length || 0}자</strong></span>
                    </div>
                    {selectedItem.session?.lastUpdated && (
                      <span className="text-[10px] text-slate-500">
                        최종 갱신: {formatDateTime(selectedItem.session.lastUpdated)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Individual Focus Logs Ticker */}
                <div className="rounded-xl border border-slate-850 bg-slate-900/10 p-5 shadow-lg flex flex-col">
                  <h3 className="font-extrabold text-white text-sm border-b border-slate-800 pb-3 mb-4 flex items-center gap-2">
                    <Clock className="h-4.5 w-4.5 text-indigo-400" />
                    이탈 로그 및 접속 기록
                  </h3>

                  {/* Session status info */}
                  {selectedItem.session && (
                    <div className="mb-4 rounded-lg bg-slate-950/50 border border-slate-850 p-3 text-xs space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-slate-450">누적 화면 이탈:</span>
                        <span className={`font-bold ${selectedItem.session.awayCount > 0 ? "text-red-400" : "text-slate-400"}`}>
                          {selectedItem.session.awayCount}회
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-450">연결 현재 상태:</span>
                        <span className={`font-bold ${
                          selectedItem.session.status === "active"
                            ? "text-emerald-450"
                            : selectedItem.session.status === "away"
                            ? "text-red-450"
                            : "text-slate-500"
                        }`}>
                          {selectedItem.session.status === "active"
                            ? "작성 중"
                            : selectedItem.session.status === "away"
                            ? "화면 이탈함"
                            : "오프라인"}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Logs Timeline */}
                  <div className="flex-1 overflow-y-auto max-h-[300px] space-y-3.5 pr-1">
                    {!selectedItem.session?.logs || selectedItem.session.logs.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-center text-xs text-slate-600 py-12">
                        기록된 세션 동작 로그가 없습니다.
                      </div>
                    ) : (
                      selectedItem.session.logs
                        .slice()
                        .reverse() // Latest logs at top
                        .map((log, idx) => {
                          const isAway = log.event === "blur";
                          const isLogin = log.event === "login";
                          const isLogout = log.event === "logout" || log.event === "offline";
                          
                          let logBadge = "border-slate-800 bg-slate-900 text-slate-400";
                          if (isAway) logBadge = "border-red-500/20 bg-red-950/20 text-red-400";
                          if (isLogin) logBadge = "border-emerald-500/10 bg-emerald-950/30 text-emerald-400";
                          if (isLogout) logBadge = "border-orange-500/10 bg-orange-950/20 text-orange-450";

                          return (
                            <div key={idx} className="relative pl-4 border-l border-slate-800 text-xs">
                              {/* Dot status */}
                              <span className={`absolute -left-1.5 top-1.5 h-3 w-3 rounded-full border-2 ${
                                isAway ? "bg-red-500 border-slate-950" : isLogin ? "bg-emerald-500 border-slate-950" : "bg-slate-600 border-slate-950"
                              }`}></span>
                              
                              <div className="flex items-center justify-between font-semibold">
                                <span className={`px-1.5 py-0.5 rounded text-[10px] border ${logBadge}`}>
                                  {isAway ? "이탈" : isLogin ? "로그인" : isLogout ? "종료" : log.event}
                                </span>
                                <span className="text-[10px] font-mono text-slate-500">
                                  {formatDateTime(log.timestamp).split(" ")[1]}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-slate-400 leading-normal">
                                {log.detail || ""}
                              </p>
                            </div>
                          );
                        })
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 rounded-xl border border-slate-850 bg-slate-900/10 p-12 text-center text-slate-500 text-sm flex flex-col items-center justify-center">
              <BookOpen className="h-10 w-10 text-slate-700 mb-2" />
              좌측 목록에서 조회를 원하는 학생을 선택하세요.
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 px-6 text-center text-xs text-slate-500 mt-auto">
        <p>© 2026 고등학교 수행평가 모니터링 시스템 • 관리자 전용 콘솔</p>
      </footer>
    </div>
  );
}

export default function AdminSubmissionsPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
          <p className="text-lg font-medium text-slate-400">보안 인증 및 정보 로딩 중...</p>
        </div>
      </div>
    }>
      <SubmissionsContent />
    </Suspense>
  );
}

