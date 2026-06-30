"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useFocusMonitor } from "@/hooks/useFocusMonitor";
import { dbService } from "@/lib/db";
import { Save, LogOut, CheckCircle, AlertTriangle, Clock, FileText, Sparkles } from "lucide-react";

export default function StudentAssessmentPage() {
  const router = useRouter();
  const { student, seatId, activeSession, logoutStudent, loading, refreshSession } = useAuth();

  const [text, setText] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("saved");
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Monitor tab visibility and focus
  useFocusMonitor(student ? student.id : null, activeSession);

  // Redirect if not logged in
  useEffect(() => {
    if (!loading && (!student || !seatId)) {
      router.push("/");
    }
  }, [student, seatId, loading, router]);

  // Load initial content from db once session is ready
  useEffect(() => {
    if (activeSession && text === "") {
      setText(activeSession.inputText || "");
    }
  }, [activeSession]);

  // Timer stopwatch effect
  useEffect(() => {
    if (isSubmitted) return;
    const interval = setInterval(() => {
      setElapsedTime((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isSubmitted]);

  // Format stopwatch time (MM:SS)
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Debounced autosave implementation
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    setText(newText);
    setSaveStatus("saving");

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    // Debounce save for 1.2 seconds after typing stops
    saveTimeoutRef.current = setTimeout(async () => {
      if (!student) return;
      try {
        await dbService.updateSession(student.id, {
          inputText: newText,
          charCount: newText.length,
        });
        setSaveStatus("saved");
      } catch (err) {
        console.error("Autosave error:", err);
        setSaveStatus("error");
      }
    }, 1200);
  };

  const handleManualSave = async () => {
    if (!student) return;
    setSaveStatus("saving");
    try {
      await dbService.updateSession(student.id, {
        inputText: text,
        charCount: text.length,
      });
      setSaveStatus("saved");
    } catch (err) {
      console.error("Manual save error:", err);
      setSaveStatus("error");
    }
  };

  const handleSubmit = async () => {
    if (!confirm("정말로 수행평가를 제출하고 종료하시겠습니까?\n제출 후에는 수정할 수 없습니다.")) {
      return;
    }
    
    setIsSubmitted(true);
    // Explicitly update status to offline on submit
    if (student) {
      const timestamp = new Date().toISOString();
      const currentLogs = activeSession ? activeSession.logs : [];
      await dbService.updateSession(student.id, {
        status: "offline",
        logs: [
          ...currentLogs,
          {
            event: "logout",
            timestamp,
            detail: "학생이 최종 제출 완료 후 정상 종료함",
          },
        ],
      });
    }

    // Call logout to clear context
    await logoutStudent();
  };

  if (loading || !student || !seatId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent"></div>
          <p className="text-lg font-medium text-slate-400">학적 확인 및 좌석 입장 중...</p>
        </div>
      </div>
    );
  }

  // Seat Display Label formatting
  const seatKeyParts = seatId.split("-");
  const formattedSeat = `${seatKeyParts[0]}열 ${seatKeyParts[1]}분단 - ${
    seatKeyParts[2] === "A" ? "좌측" : "우측"
  }석`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      {/* Student Banner/Bar */}
      <header className="border-b border-slate-800 bg-slate-900/40 py-3.5 px-6 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Student Info */}
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-emerald-500/10 px-3 py-1 text-xs font-extrabold text-emerald-400 ring-1 ring-emerald-500/20">
              {student.id}
            </div>
            <div>
              <span className="text-lg font-bold text-white">{student.name} 학생</span>
              <span className="ml-2 text-xs text-slate-400">
                {student.grade}학년 {student.classNum}반 {student.number}번
              </span>
            </div>
          </div>

          {/* Seat & Status */}
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <div className="rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-1.5 text-xs font-semibold text-slate-300">
              좌석: <span className="text-emerald-400 font-bold">{formattedSeat}</span>
            </div>

            {/* Connection / Page State Indicator */}
            {activeSession?.status === "away" ? (
              <div className="flex items-center gap-1.5 rounded-full bg-red-950/50 px-3 py-1 text-xs font-bold text-red-400 border border-red-500/20 animate-pulse">
                <span className="h-2 w-2 rounded-full bg-red-500"></span>
                이탈 상태
              </div>
            ) : (
              <div className="flex items-center gap-1.5 rounded-full bg-emerald-950/40 px-3 py-1 text-xs font-bold text-emerald-400 border border-emerald-500/20">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping"></span>
                연결 정상
              </div>
            )}

            {/* Time Elapsed */}
            <div className="flex items-center gap-1 text-slate-400">
              <Clock className="h-4 w-4 text-emerald-400" />
              <span className="font-mono font-bold text-slate-200">{formatTime(elapsedTime)}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Warning Banner */}
      <div className="border-b border-red-950/20 bg-red-950/20 px-6 py-2.5 text-center text-xs font-medium text-red-400 flex items-center justify-center gap-2">
        <AlertTriangle className="h-4 w-4 flex-shrink-0 animate-bounce" />
        <span>
          <strong>주의:</strong> 평가 화면을 벗어나거나 다른 탭/창을 클릭하면{" "}
          <strong>교사용 화면에 실시간 경고 및 로그</strong>가 기록되며 감점 요인이 될 수 있습니다.
        </span>
      </div>

      {/* Main Workspace */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
        {/* Editor Workspace */}
        <div className="flex flex-1 flex-col rounded-xl border border-slate-800 bg-slate-900/25 p-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-emerald-400" />
              <h2 className="font-bold text-white text-base">답안 작성 란</h2>
            </div>
            {/* AutoSave Indicator */}
            <div className="flex items-center gap-2 text-xs">
              {saveStatus === "saving" && (
                <span className="flex items-center gap-1 text-slate-400">
                  <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-400 border-t-transparent"></div>
                  자동 저장 중...
                </span>
              )}
              {saveStatus === "saved" && (
                <span className="flex items-center gap-1 text-emerald-400 font-medium">
                  <CheckCircle className="h-3.5 w-3.5" />
                  클라우드 저장 완료
                </span>
              )}
              {saveStatus === "error" && (
                <span className="flex items-center gap-1 text-red-400 font-medium">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  저장 오류 발생!
                </span>
              )}
              <button
                onClick={handleManualSave}
                title="수동 저장"
                className="ml-2 rounded bg-slate-800 p-1.5 hover:bg-slate-700 transition"
              >
                <Save className="h-3.5 w-3.5 text-slate-300" />
              </button>
            </div>
          </div>

          {/* Text Area */}
          <textarea
            value={text}
            onChange={handleTextChange}
            placeholder="여기에 수행평가 답안을 작성하세요. 입력하시는 내용은 실시간으로 자동 저장되며, 교사가 화면에서 확인하고 있습니다."
            className="flex-1 w-full rounded-lg border border-slate-800 bg-slate-950 p-4 font-sans text-base leading-relaxed text-slate-100 placeholder-slate-600 outline-none transition focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 resize-none min-h-[300px]"
          />

          {/* Workspace Footer Statistics */}
          <div className="mt-4 flex items-center justify-between border-t border-slate-850 pt-3 text-xs text-slate-400">
            <div className="flex gap-4">
              <span>
                공백 포함: <strong className="text-slate-200">{text.length}자</strong>
              </span>
              <span>
                공백 제외:{" "}
                <strong className="text-slate-200">{text.replace(/\s/g, "").length}자</strong>
              </span>
              <span>
                단어 수:{" "}
                <strong className="text-slate-200">
                  {text.trim() === "" ? 0 : text.trim().split(/\s+/).length}개
                </strong>
              </span>
            </div>
            {activeSession && activeSession.awayCount > 0 && (
              <span className="text-red-400 font-bold flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5" />
                이탈 횟수: {activeSession.awayCount}회
              </span>
            )}
          </div>
        </div>

        {/* Sidebar Controls */}
        <div className="flex flex-col gap-4 lg:w-80">
          {/* Assessment Info Card */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/30 p-5 backdrop-blur-md">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-emerald-400" />
              수행평가 유의사항
            </h3>
            <ul className="mt-3 space-y-2.5 text-xs text-slate-400 list-disc list-inside">
              <li>인터넷 검색이나 메모장 등 외부 파일 열람 시 경고가 발생합니다.</li>
              <li>평가 시간 동안에는 스마트폰 및 타 사이트 접속이 금지됩니다.</li>
              <li>모든 이탈 이력은 교사의 모니터링 화면에 초 단위로 기록됩니다.</li>
              <li>작성이 완료되면 반드시 아래의 [제출 완료] 버튼을 눌러주세요.</li>
            </ul>
          </div>

          {/* Action Buttons */}
          <div className="mt-auto space-y-3">
            <button
              onClick={handleSubmit}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/10 transition hover:bg-emerald-400 active:scale-[0.98]"
            >
              <CheckCircle className="h-4 w-4" />
              수행평가 제출 완료
            </button>
            <button
              onClick={async () => {
                if (confirm("임시 로그아웃 하시겠습니까? (작성 중인 내용은 저장됩니다.)")) {
                  await logoutStudent();
                }
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-850 bg-slate-900/40 py-3 text-sm font-bold text-slate-400 transition hover:bg-slate-850 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
              임시 로그아웃
            </button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-slate-950 py-3 px-6 text-center text-xs text-slate-600">
        <p>실시간 암호화 전송 중 • C-Secure Protocol Active</p>
      </footer>
    </div>
  );
}
