"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * 스크롤 등장 — `.reveal`, `.draw-line`, `.draw-check` 요소를 화면에 들어올 때
 * 떠오르게 한다.
 *
 * 기본은 "다 보이는 상태"다. 이 컴포넌트가 뜬 순간 **화면보다 아래에 있는**
 * 요소에만 `is-pending`을 붙여 숨기고, 화면에 들어오면 뗀다. 이미 화면 안에
 * 있던 요소는 건드리지 않는다 — 사용자가 이미 본 걸 숨겼다 다시 보여주면
 * 깜빡임이다. 이렇게 하면 JS가 없거나 늦게 붙거나, 검색엔진 봇처럼 뷰포트를
 * 페이지 높이만큼 늘려 렌더하는 경우에도 내용이 전부 그대로 보인다.
 *
 * 마케팅 레이아웃에 한 번만 둔다. 페이지를 옮기면(pathname 변경) 다시 훑는다.
 */

const SELECTOR = ".reveal, .draw-line, .draw-check";

export function RevealObserver() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.remove("is-pending");
          io.unobserve(entry.target);
        }
      },
      // 아래쪽 10%를 깎아, 화면 끝에 살짝 걸쳤을 때가 아니라 조금 올라왔을 때 뜬다.
      { rootMargin: "0px 0px -10% 0px" },
    );

    const fold = window.innerHeight;
    const pending: Element[] = [];
    for (const el of document.querySelectorAll(SELECTOR)) {
      if (el.getBoundingClientRect().top <= fold) continue;
      el.classList.add("is-pending");
      pending.push(el);
      io.observe(el);
    }

    return () => {
      io.disconnect();
      for (const el of pending) el.classList.remove("is-pending");
    };
  }, [pathname]);

  return null;
}
