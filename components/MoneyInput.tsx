"use client";

import { useEffect, useState } from "react";
import { parseWon } from "@/lib/budget";

type Props = {
  value: number | null;
  onChange: (v: number | null) => void;
  allowEmpty?: boolean;
  placeholder?: string;
  className?: string;
  "aria-label"?: string;
};

// 금액 입력칸. "120만", "1,200,000" 모두 입력 가능. 포커스가 빠지면 콤마로 정리.
export default function MoneyInput({ value, onChange, allowEmpty, placeholder, className, ...rest }: Props) {
  const fmt = (v: number | null) => (v === null ? "" : v.toLocaleString("ko-KR"));
  const [text, setText] = useState(fmt(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setText(fmt(value));
  }, [value, focused]);

  return (
    <input
      {...rest}
      inputMode="numeric"
      value={text}
      placeholder={placeholder}
      onFocus={(e) => {
        setFocused(true);
        e.currentTarget.select();
      }}
      onChange={(e) => {
        setText(e.target.value);
        const n = parseWon(e.target.value);
        if (n !== null) onChange(n);
        else if (e.target.value.trim() === "" && allowEmpty) onChange(null);
      }}
      onBlur={() => {
        setFocused(false);
        const n = parseWon(text);
        if (n === null && !allowEmpty) onChange(0);
        setText(fmt(n ?? (allowEmpty ? null : 0)));
      }}
      className={`rounded-lg border border-line bg-card px-2 py-1.5 text-right tabular-nums outline-none focus:border-brand ${className ?? ""}`}
    />
  );
}
