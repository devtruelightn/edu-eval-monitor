"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Shield, Key, ArrowRight, Home } from "lucide-react";
import Link from "next/link";

export default function AdminLoginPage() {
  const router = useRouter();
  const { isAdmin, loginAdmin, loading } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Redirect if already logged in as admin
  useEffect(() => {
    if (!loading && isAdmin) {
      router.push("/admin/dashboard");
    }
  }, [isAdmin, loading, router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!password.trim()) {
      setError("비밀번호를 입력해주세요.");
      return;
    }

    const success = loginAdmin(password.trim());
    if (success) {
      router.push("/admin/dashboard");
    } else {
      setError("비밀번호가 올바르지 않습니다. 다시 시도해 주세요.");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
          <p className="text-lg font-medium text-slate-400">보안 로딩 중...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      {/* Back button */}
      <div className="p-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/30 px-3 py-1.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-white transition"
        >
          <Home className="h-3.5 w-3.5" />
          학생 로그인 화면으로 돌아가기
        </Link>
      </div>

      <div className="flex flex-1 items-center justify-center px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-850 bg-slate-900/30 p-8 shadow-2xl backdrop-blur-md">
          {/* Logo / Title */}
          <div className="flex flex-col items-center text-center">
            <div className="rounded-xl bg-indigo-500/10 p-3 text-indigo-400 ring-1 ring-indigo-500/20">
              <Shield className="h-8 w-8" />
            </div>
            <h1 className="mt-4 text-2xl font-bold text-white tracking-tight">수행평가 감독 교사 로그인</h1>
            <p className="mt-1.5 text-sm text-slate-400">
              실시간 모니터링 및 학생 제어 콘솔에 로그인합니다.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            {error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-slate-300">관리자 비밀번호</label>
              <div className="relative mt-2">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                  <Key className="h-4 w-4" />
                </span>
                <input
                  type="password"
                  required
                  placeholder="관리 비밀번호 입력"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full rounded-lg border border-slate-700 bg-slate-950/50 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-550 shadow-inner outline-none transition focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  autoFocus
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-500 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/10 hover:bg-indigo-400 transition duration-200 active:scale-[0.98]"
            >
              로그인
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Guide info */}
          <div className="mt-6 border-t border-slate-850 pt-4 text-center">
            <p className="text-xs text-slate-500">
              초기 기본 비밀번호: <strong className="text-indigo-400 font-mono">admin1234</strong>
            </p>
          </div>
        </div>
      </div>

      <footer className="py-4 text-center text-xs text-slate-600 border-t border-slate-900 bg-slate-950/30">
        고등학교 수행평가 모니터링 시스템 • 관리자 보안 콘솔
      </footer>
    </div>
  );
}
