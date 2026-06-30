"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { dbService, Student, ActiveSession } from "@/lib/db";
import {
  Users,
  Plus,
  Edit2,
  Trash2,
  Check,
  X,
  Search,
  Shield,
  Armchair,
  Database,
  ArrowUpDown
} from "lucide-react";
import Link from "next/link";

export default function AdminStudentsPage() {
  const router = useRouter();
  const { isAdmin, loading } = useAuth();

  const [students, setStudents] = useState<Student[]>([]);
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Form states
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [grade, setGrade] = useState(3);
  const [classNum, setClassNum] = useState(1);
  const [number, setNumber] = useState(1);
  const [assignedSeat, setAssignedSeat] = useState<string | null>(null);
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Redirect if not admin
  useEffect(() => {
    if (!loading && !isAdmin) {
      router.push("/admin/login");
    }
  }, [isAdmin, loading, router]);

  // Subscribe to databases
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

  // Seed default students if database is empty
  const handleSeedDefaultData = async () => {
    if (!confirm("기본 샘플 학생 8명의 데이터를 일괄 등록하겠습니까?")) {
      return;
    }
    
    setError(null);
    try {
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

      for (const s of defaultStudents) {
        await dbService.saveStudent(s);
      }
      
      setSuccessMsg("성공적으로 샘플 학생 데이터를 복원 등록하였습니다.");
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: any) {
      setError("샘플 복원 중 에러 발생: " + e.message);
    }
  };

  const handleAddOrEditStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!id.trim() || !name.trim()) {
      setError("학번과 이름을 모두 입력해주세요.");
      return;
    }

    // If adding a new student, check for duplicates
    if (!editingId) {
      const exists = students.some((s) => s.id === id.trim());
      if (exists) {
        setError("이미 존재하는 학번입니다. 다른 학번을 입력하세요.");
        return;
      }
    }

    try {
      const studentData: Student = {
        id: id.trim(),
        name: name.trim(),
        grade: Number(grade),
        classNum: Number(classNum),
        number: Number(number),
        assignedSeat: assignedSeat,
      };

      await dbService.saveStudent(studentData);
      
      // Reset form
      setId("");
      setName("");
      setGrade(3);
      setClassNum(1);
      setNumber(students.length + 2); // incremental suggest
      setAssignedSeat(null);
      setEditingId(null);
      
      setSuccessMsg(editingId ? "학생 정보가 수정되었습니다." : "새로운 학생이 성공적으로 등록되었습니다.");
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: any) {
      setError("학생 저장 중 에러 발생: " + e.message);
    }
  };

  const startEdit = (student: Student) => {
    setEditingId(student.id);
    setId(student.id);
    setName(student.name);
    setGrade(student.grade);
    setClassNum(student.classNum);
    setNumber(student.number);
    setAssignedSeat(student.assignedSeat);
    setError(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setId("");
    setName("");
    setGrade(3);
    setClassNum(1);
    setNumber(students.length + 1);
    setAssignedSeat(null);
    setError(null);
  };

  const handleDelete = async (studentId: string, name: string) => {
    if (!confirm(`정말로 ${name} 학생(${studentId})의 모든 정보를 학적부에서 삭제하시겠습니까?\n이 작업은 복구할 수 없습니다.`)) {
      return;
    }

    try {
      await dbService.deleteStudent(studentId);
      // Clean up session if any
      await dbService.deleteSession(studentId);
      
      setSuccessMsg("학생 학적이 삭제되었습니다.");
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (e: any) {
      setError("삭제 중 에러 발생: " + e.message);
    }
  };

  const handleClearSeat = async (student: Student) => {
    if (!confirm(`${student.name} 학생의 배정 좌석을 해제하시겠습니까?`)) return;
    try {
      await dbService.saveStudent({
        ...student,
        assignedSeat: null,
      });
      // also set their active session to offline
      const session = sessions.find((s) => s.id === student.id);
      if (session) {
        await dbService.updateSession(student.id, {
          status: "offline",
        });
      }
    } catch (e: any) {
      console.error(e);
    }
  };

  const filteredStudents = students.filter((s) => {
    const term = searchTerm.toLowerCase();
    return (
      s.name.toLowerCase().includes(term) ||
      s.id.toLowerCase().includes(term) ||
      (s.assignedSeat && s.assignedSeat.toLowerCase().includes(term))
    );
  });

  const getSeatLabel = (seatId: string | null) => {
    if (!seatId) return "";
    const parts = seatId.split("-");
    return `${parts[0]}열 ${parts[1]}분단 - ${parts[2] === "A" ? "좌석A" : "좌석B"}`;
  };

  if (loading || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-955 text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
          <p className="text-lg font-medium text-slate-400">데이터 로딩 중...</p>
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
              className="rounded-lg border border-slate-800 bg-slate-900/40 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition"
            >
              답안 실시간 확인
            </Link>
            <Link
              href="/admin/students"
              className="rounded-lg bg-indigo-500 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-indigo-500/10"
            >
              학생 학적 관리
            </Link>
          </div>
        </div>
      </nav>

      {/* Main Grid Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 flex flex-col lg:flex-row gap-6">
        
        {/* Left Side: Student Register / Edit Form */}
        <div className="lg:w-80 flex-shrink-0">
          <div className="rounded-xl border border-slate-850 bg-slate-900/20 p-5 shadow-xl sticky top-24">
            <h3 className="text-base font-bold text-white flex items-center gap-2 mb-1">
              <Database className="h-4.5 w-4.5 text-indigo-400" />
              {editingId ? "학생 정보 수정" : "신규 학생 개별 등록"}
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              {editingId ? "선택한 학생의 인적사항을 변경합니다." : "수행평가를 치를 학생을 개별 등록합니다."}
            </p>

            <form onSubmit={handleAddOrEditStudent} className="space-y-4">
              {error && (
                <div className="rounded border border-red-500/20 bg-red-500/10 p-2.5 text-xs text-red-400">
                  {error}
                </div>
              )}
              {successMsg && (
                <div className="rounded border border-emerald-500/20 bg-emerald-500/10 p-2.5 text-xs text-emerald-450">
                  {successMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-350">학번 (로그인 ID)</label>
                <input
                  type="text"
                  required
                  placeholder="예: 30109"
                  disabled={!!editingId}
                  value={id}
                  onChange={(e) => setId(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-950/75 py-2 px-3 text-xs text-white placeholder-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-350">이름</label>
                <input
                  type="text"
                  required
                  placeholder="학생 이름"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-700 bg-slate-950/75 py-2 px-3 text-xs text-white placeholder-slate-600 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-350">학년</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={6}
                    value={grade}
                    onChange={(e) => setGrade(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-slate-700 bg-slate-950/75 py-2 px-2 text-xs text-white text-center outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-350">반</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={20}
                    value={classNum}
                    onChange={(e) => setClassNum(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-slate-700 bg-slate-950/75 py-2 px-2 text-xs text-white text-center outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-350">번호</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={50}
                    value={number}
                    onChange={(e) => setNumber(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-slate-700 bg-slate-950/75 py-2 px-2 text-xs text-white text-center outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 flex items-center justify-center gap-1.5 rounded bg-indigo-550 hover:bg-indigo-500 text-white font-bold py-2.5 text-xs transition"
                >
                  {editingId ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {editingId ? "저장 완료" : "학생 추가"}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="rounded border border-slate-800 bg-slate-900 px-3 py-2.5 text-xs text-slate-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </form>

            {/* Quick Demo Re-Seeder */}
            {!editingId && (
              <div className="mt-5 border-t border-slate-850 pt-4 space-y-2">
                <p className="text-[10px] text-slate-450 leading-relaxed">
                  데이터베이스가 비어있거나, 초기 테스트를 빠르게 시작하려면 샘플 데이터를 입력해보세요.
                </p>
                <button
                  onClick={handleSeedDefaultData}
                  className="w-full flex items-center justify-center gap-1 bg-slate-850 hover:bg-slate-800 text-slate-300 rounded border border-slate-800 py-2 text-xs font-semibold transition"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                  샘플 학생 8명 데이터 등록
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Student Database Table */}
        <div className="flex-1 rounded-xl border border-slate-850 bg-slate-900/10 p-5 shadow-xl backdrop-blur-md flex flex-col">
          
          {/* Header Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4 mb-4 gap-3">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="h-5 w-5 text-indigo-400" />
                학적부 및 배정 좌석 리스트
              </h3>
              <p className="text-xs text-slate-400">평가에 로그인할 수 있는 전체 학생 리스트</p>
            </div>
            
            {/* Search Input */}
            <div className="relative w-full sm:w-60">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                placeholder="이름 또는 학번 검색..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs rounded-lg border border-slate-700 bg-slate-950/75 py-2 pl-9 pr-3 text-white placeholder-slate-500 outline-none focus:border-indigo-500 transition"
              />
            </div>
          </div>

          {/* Student Table */}
          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-450 uppercase font-semibold">
                  <th className="py-3 px-4">학번</th>
                  <th className="py-3 px-4">이름</th>
                  <th className="py-3 px-4">학년/반/번호</th>
                  <th className="py-3 px-4">배정 좌석 상태</th>
                  <th className="py-3 px-4 text-right">관리 작업</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-850/60">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-12 text-slate-500 text-xs">
                      등록된 학생이 없거나 일치하는 검색 결과가 없습니다.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((std) => {
                    const session = sessions.find((s) => s.id === std.id && s.status !== "offline");
                    const isOnline = !!session;

                    return (
                      <tr key={std.id} className="hover:bg-slate-900/30 transition text-slate-300">
                        <td className="py-3 px-4 font-mono font-bold text-white">{std.id}</td>
                        <td className="py-3 px-4 font-extrabold text-sm">{std.name}</td>
                        <td className="py-3 px-4">
                          {std.grade}학년 {std.classNum}반 {std.number}번
                        </td>
                        <td className="py-3 px-4">
                          {std.assignedSeat ? (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] bg-indigo-950/80 border border-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded flex items-center gap-1 font-semibold">
                                <Armchair className="h-3 w-3" />
                                {getSeatLabel(std.assignedSeat)}
                              </span>
                              {isOnline && (
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                              )}
                              <button
                                onClick={() => handleClearSeat(std)}
                                title="좌석 배정 해제"
                                className="text-[10px] text-slate-500 hover:text-red-400 font-bold transition px-1"
                              >
                                (해제)
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-600 italic">좌석 미지정</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right space-x-1.5">
                          <button
                            onClick={() => startEdit(std)}
                            className="inline-flex items-center gap-1 text-slate-400 hover:text-indigo-400 bg-slate-900 border border-slate-800 rounded px-2 py-1 transition"
                            title="정보 수정"
                          >
                            <Edit2 className="h-3 w-3" />
                            수정
                          </button>
                          <button
                            onClick={() => handleDelete(std.id, std.name)}
                            className="inline-flex items-center gap-1 text-red-500 hover:text-white hover:bg-red-950/20 border border-red-500/25 rounded px-2 py-1 transition"
                            title="삭제"
                          >
                            <Trash2 className="h-3 w-3" />
                            삭제
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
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
