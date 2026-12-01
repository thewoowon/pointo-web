"use client";

import { useEffect, useRef } from "react";

import { toManCheon, withComma } from "@/content/stats";

/**
 * 숫자가 0에서 목표값까지 올라간다.
 *
 * 서버 렌더에는 **최종값**이 들어간다. 검색엔진·JS 꺼진 브라우저·늦게 붙는
 * 하이드레이션 모두 정답을 본다. 문제는 사용자가 이미 최종값을 본 뒤에 0으로
 * 되돌리면 숫자가 깜빡인다는 것이다. 그래서 되돌리기 전에 확인한다:
 *
 *   - 화면 밖에 있다            → 0으로 돌려 두고, 들어오면 센다
 *   - 화면 안인데 아직 투명하다 → 등장 애니메이션 중이라 안 보였다. 센다
 *   - 화면 안이고 이미 보인다   → 이미 읽었다. 그대로 둔다
 *
 * "투명한가"는 가장 가까운 `[data-motion]` 조상의 opacity로 본다(히어로 지표는
 * 살짝 늦게 떠오른다).
 */

type Format = "comma" | "manCheon";

const FORMAT: Record<Format, (n: number) => string> = {
  comma: withComma,
  manCheon: toManCheon,
};

const DURATION_MS = 1600;
/** 처음엔 빠르게, 끝에서 천천히 — 숫자가 "도착"하는 느낌. */
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

export function CountUp({
  value,
  format = "comma",
  suffix = "",
}: {
  value: number;
  format?: Format;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const final = `${FORMAT[format](value)}${suffix}`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rect = el.getBoundingClientRect();
    const onScreen = rect.top < window.innerHeight && rect.bottom > 0;
    const host = el.closest<HTMLElement>("[data-motion]");
    const stillHidden = host ? Number(getComputedStyle(host).opacity) < 0.05 : false;
    if (onScreen && !stillHidden) return;

    const render = (n: number) => {
      el.textContent = `${FORMAT[format](Math.round(n))}${suffix}`;
    };
    render(0);

    let frame = 0;
    const run = () => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION_MS);
        render(value * easeOutExpo(t));
        if (t < 1) frame = requestAnimationFrame(tick);
        else el.textContent = final;
      };
      frame = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        run();
      },
      { threshold: 0.6 },
    );
    io.observe(el);

    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = final;
    };
  }, [value, format, suffix, final]);

  return (
    <span ref={ref} className="tabular">
      {final}
    </span>
  );
}
