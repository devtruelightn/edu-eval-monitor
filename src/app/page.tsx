"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { dbService, Student, ActiveSession } from "@/lib/db";
import { Monitor, User, CreditCard, Armchair, ArrowRight, Shield } from "lucide-react";
import Link from "next/link";

export default function StudentLoginPage() {
  const router = useRouter();
  const { student, seatId, loginStudent, loading } = useAuth();

  const [studentId, setStudentId] = useState("");
  const [name, setName] = useState("");
  const [selectedSeat, setSelectedSeat] = useState<string | null>(null);
  const [activeSessions, setActiveSessions] = useState<ActiveSession[]>([]);
  const [registeredStudents, setRegisteredStudents] = useState<Student[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Redirect if already logged in
  useEffect(() => {
    if (!loading && student && seatId) {
      router.push("/student");
    }
  }, [student, seatId, loading, router]);

  // Load active sessions & student list for seat availability and test guidance
  useEffect(() => {
    const unsubSessions = dbService.subscribeSessions((sessions) => {
      setActiveSessions(sessions);
    });
    const unsubStudents = dbService.subscribeStudents((students) => {
      setRegisteredStudents(students);
    });
    return () => {
      unsubSessions();
      unsubStudents();
    };
  }, []);

  // Check if a specific seat is occupied
  const getSeatStatus = (seatKey: string) => {
    const session = activeSessions.find((s) => s.seatId === seatKey && s.status === "active");
    return session ? { occupied: true, studentName: session.studentName } : { occupied: false };
  };

  const handleSeatClick = (seatKey: string) => {
    const { occupied } = getSeatStatus(seatKey);
    if (!occupied) {
      setSelectedSeat(seatKey);
      setError(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!studentId.trim()) {
      setError("학번을 입력해주세요.");
      return;
    }
    if (!name.trim()) {
      setError("이름을 입력해주세요.");
      return;
    }
    if (!selectedSeat) {
      setError("교실 배치도에서 본인의 자리를 선택해주세요.");
      return;
    }

    setIsSubmitting(true);

    // Verify student name matches the ID in pre-registered database
    const matchingStudent = registeredStudents.find((s) => s.id === studentId.trim());
    if (!matchingStudent) {
      setError("등록되지 않은 학번입니다. (테스트용 학번: 30101~30108)");
      setIsSubmitting(false);
      return;
    }

    if (matchingStudent.name !== name.trim()) {
      setError("학번과 이름이 일치하지 않습니다. 다시 확인해주세요.");
      setIsSubmitting(false);
      return;
    }

    const result = await loginStudent(studentId.trim(), selectedSeat);
    if (result.success) {
      router.push("/student");
    } else {
      setError(result.error || "로그인에 실패했습니다.");
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-955 text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent"></div>
          <p className="text-lg font-medium text-slate-400">시스템 로딩 중...</p>
        </div>
      </div>
    );
  }

  // Seating grid configuration
  const rows = [1, 2, 3];
  const cols = [1, 2, 3, 4];
  const deskSides: ("A" | "B")[] = ["A", "B"]; // A = Left, B = Right

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 text-slate-100">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/50 py-4 px-6 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-emerald-500/10 p-2 text-emerald-400 ring-1 ring-emerald-500/20">
              <Monitor className="h-6 w-6" />
            </div>
            <div>
              <h1 className="font-bold tracking-tight text-lg sm:text-xl">수행평가 화면 모니터링</h1>
              <p className="text-xs text-slate-400">High School Performance Assessment Monitoring</p>
            </div>
          </div>
          <Link
            href="/admin/login"
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/30 px-3.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <Shield className="h-3.5 w-3.5" />
            교사/관리자 로그인
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8 lg:flex-row lg:px-8">
        {/* Left Side: Login Form */}
        <div className="flex flex-col justify-center lg:w-5/12">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 shadow-xl backdrop-blur-md sm:p-8">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">학생 평가 로그인</h2>
            <p className="mt-2 text-sm text-slate-400">
              본인의 학번, 이름을 입력하고 교실 배치도에서 자리를 선택하여 로그인하세요.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-400">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-300">학번</label>
                <div className="relative mt-1.5">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                    <CreditCard className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="예: 30101 (3학년 1반 1번)"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="block w-full rounded-lg border border-slate-700 bg-slate-950/50 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 shadow-inner outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-300">이름</label>
                <div className="relative mt-1.5">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                    <User className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="성명을 입력하세요"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="block w-full rounded-lg border border-slate-700 bg-slate-950/50 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 shadow-inner outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-300">선택된 자리</label>
                <div className="relative mt-1.5">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                    <Armchair className="h-4 w-4" />
                  </span>
                  <input
                    type="text"
                    readOnly
                    placeholder="우측 배치도에서 자리를 탭하여 선택하세요"
                    value={
                      selectedSeat
                        ? `${selectedSeat.split("-")[0]}열 ${selectedSeat.split("-")[1]}분단 - ${
                            selectedSeat.split("-")[2] === "A" ? "좌측" : "우측"
                          }석`
                        : ""
                    }
                    className="block w-full rounded-lg border border-slate-700 bg-slate-900/50 py-2.5 pl-10 pr-4 text-sm text-emerald-400 font-semibold cursor-default outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-50"
              >
                {isSubmitting ? "로그인 처리 중..." : "수행평가 시작하기"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Test Credentials Helper */}
            <div className="mt-6 rounded-lg border border-slate-800 bg-slate-950/30 p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                테스트 데이터 가이드 (데모 모드)
              </h4>
              <div className="mt-2 text-xs text-slate-400 space-y-1">
                <p>Firebase 미연결 시 로컬 스토리지 데이터로 자동 구동됩니다.</p>
                <p className="font-semibold text-slate-300">로그인 가능 학번/이름 예시:</p>
                <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono text-emerald-400 mt-1">
                  <span>30101 : 김민준</span>
                  <span>30102 : 이서연</span>
                  <span>30103 : 박지우</span>
                  <span>30104 : 최수빈</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-2">
                  * 학생 정보 관리 페이지에서 신규 학생을 자유롭게 추가 등록할 수 있습니다.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Seating Arrangement Layout */}
        <div className="flex flex-col lg:w-7/12">
          <div className="flex-1 rounded-2xl border border-slate-800 bg-slate-900/20 p-6 shadow-xl backdrop-blur-md sm:p-8 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">교실 자리 배치도 (칠판 기준)</h3>
                <p className="text-xs text-slate-400">본인의 좌석을 선택하세요 (3열 x 4분단, 2인 1조)</p>
              </div>
              <div className="flex gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="h-3 w-3 rounded bg-slate-800 ring-1 ring-slate-700"></div>
                  <span className="text-slate-400">빈 자리</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="h-3 w-3 rounded bg-emerald-500/20 ring-1 ring-emerald-500 text-emerald-400"></div>
                  <span className="text-slate-400">선택함</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="h-3 w-3 rounded bg-red-950/80 ring-1 ring-red-500/50"></div>
                  <span className="text-slate-400">사용 중</span>
                </div>
              </div>
            </div>

            {/* Board representation */}
            <div className="my-6 mx-auto w-3/4 rounded-md border border-slate-800 bg-slate-950/40 py-2.5 text-center text-xs font-semibold tracking-widest text-slate-500 shadow-inner">
              [ 칠 판 ] (FRONT)
            </div>

            {/* Desks Grid */}
            <div className="flex-1 grid grid-rows-3 gap-y-6 justify-center items-center py-2">
              {rows.map((row) => (
                <div key={row} className="flex gap-x-6 sm:gap-x-8">
                  {cols.map((col) => {
                    const deskId = `${row}-${col}`;
                    return (
                      <div
                        key={deskId}
                        className="flex flex-col p-1.5 rounded-lg border border-slate-800/80 bg-slate-900/60 shadow-md ring-1 ring-slate-800/40"
                      >
                        {/* Desk Label */}
                        <div className="text-[10px] text-slate-500 text-center font-semibold mb-1">
                          {row}-{col} 책상
                        </div>
                        {/* 2 Seats next to each other */}
                        <div className="flex gap-1.5">
                          {deskSides.map((side) => {
                            const seatKey = `${row}-${col}-${side}`;
                            const { occupied, studentName } = getSeatStatus(seatKey);
                            const isSelected = selectedSeat === seatKey;

                            let seatStyle = "bg-slate-850 hover:bg-slate-800 text-slate-400 border-slate-700";
                            if (occupied) {
                              seatStyle = "bg-red-950/30 text-red-400 border-red-500/30 cursor-not-allowed";
                            } else if (isSelected) {
                              seatStyle = "bg-emerald-500/20 text-emerald-400 border-emerald-500 ring-2 ring-emerald-500/50";
                            }

                            return (
                              <button
                                type="button"
                                key={seatKey}
                                disabled={occupied}
                                onClick={() => handleSeatClick(seatKey)}
                                className={`flex flex-col items-center justify-center w-11 h-12 rounded border text-xs transition duration-200 ${seatStyle}`}
                                title={occupied ? `${studentName} 로그인 중` : seatKey}
                              >
                                <Armchair className="h-4.5 w-4.5" />
                                <span className="text-[9px] mt-0.5 font-bold">
                                  {side === "A" ? "좌" : "우"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Back of Classroom */}
            <div className="mt-6 text-center text-[10px] font-semibold tracking-widest text-slate-600">
              (교실 뒤편)
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-950 py-4 px-6 text-center text-xs text-slate-500">
        <p>© 2026 고등학교 수행평가 모니터링 시스템. All rights reserved.</p>
      </footer>
    </div>
  );
}
