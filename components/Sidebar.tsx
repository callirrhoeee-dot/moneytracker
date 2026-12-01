"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { History, LayoutDashboard, LogOut, Wallet } from "lucide-react";

const NAV = [
  { href: "/", label: "대시보드", icon: LayoutDashboard },
  { href: "/budget", label: "이번 달 예산", icon: Wallet },
  { href: "/history", label: "월별 기록", icon: History },
];

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-sky to-lilac text-white shadow-soft">
        <Wallet className="size-5" />
      </span>
      <span className="text-lg font-bold tracking-tight">우리 가계부</span>
    </span>
  );
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export default function Sidebar({ userName }: { userName: string }) {
  const pathname = usePathname();

  return (
    <>
      {/* PC: 왼쪽 사이드바 */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-card px-5 py-7 lg:flex">
        <Link href="/" className="px-2">
          <Logo />
        </Link>

        <nav className="mt-10 space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition ${
                  active ? "bg-brand-soft font-semibold text-ink" : "text-muted hover:bg-paper hover:text-ink"
                }`}
              >
                {active && <span className="absolute -left-5 h-6 w-1 rounded-r-full bg-brand" />}
                <Icon className={`size-5 ${active ? "text-brand" : ""}`} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-1 border-t border-line pt-5">
          <p className="px-3 pb-2 text-sm">
            <span className="text-muted">로그인: </span>
            <b>{userName}</b>
          </p>
          <form action="/auth/signout" method="post">
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] text-muted hover:bg-paper hover:text-ink">
              <LogOut className="size-5" /> 로그아웃
            </button>
          </form>
        </div>
      </aside>

      {/* 휴대폰·태블릿: 위쪽 바 */}
      <header className="sticky top-0 z-40 border-b border-line bg-card/95 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
          <Link href="/">
            <Logo />
          </Link>
          <form action="/auth/signout" method="post">
            <button aria-label="로그아웃" className="rounded-lg p-2 text-muted hover:bg-paper">
              <LogOut className="size-5" />
            </button>
          </form>
        </div>
        <nav className="flex gap-1 px-3 pb-2">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm ${
                  active ? "bg-brand-soft font-semibold text-brand" : "text-muted"
                }`}
              >
                <Icon className="size-4" />
                {label}
              </Link>
            );
          })}
        </nav>
      </header>
    </>
  );
}
