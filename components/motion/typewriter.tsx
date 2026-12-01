"use client";

import { useEffect, useRef } from "react";

/**
 * 단어를 한 글자씩 쳤다 지우며 돌려 보여준다.
 *
 * 한글은 음절 단위로 찍으면 "카 → 카페"처럼 뚝뚝 끊겨서 타자 느낌이 안 난다.
 * 실제 두벌식 입력기처럼 자모 단계를 밟는다:
 *
 *   카페   ㅋ → 카 → 캎 → 카페       (받침으로 붙었다가 모음이 오면 넘어간다)
 *   볼링장 ㅂ → 보 → 볼 → 볼ㄹ → 볼리 → 볼링 → 볼링ㅈ → 볼링자 → 볼링장
 *
 * 서버 렌더에는 첫 단어가 완성된 채로 들어간다. 그래서 JS가 늦게 붙어도
 * 빈칸이 보이지 않고, 동작을 줄이는 설정(prefers-reduced-motion)이면 그
 * 상태로 멈춰 있는다. 화면 읽기 프로그램용 문장은 부모가 따로 둔다 — 이
 * 요소는 계속 바뀌므로 aria-hidden이다.
 *
 * 글자는 React 상태가 아니라 textContent로 바꾼다. 70ms마다 리렌더할 이유가 없다.
 */

const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
/** 초성 인덱스 → 같은 자음의 종성 인덱스. ㄸ·ㅃ·ㅉ은 받침이 될 수 없다(-1). */
const CHO_TO_JONG = [1, 2, 4, 7, -1, 8, 16, 17, -1, 19, 20, 21, 22, -1, 23, 24, 25, 26, 27];

const HANGUL_BASE = 0xac00;
const HANGUL_COUNT = 11172;

const isHangul = (ch: string) => {
  const code = ch.charCodeAt(0) - HANGUL_BASE;
  return code >= 0 && code < HANGUL_COUNT;
};

/** 한 단어를 쳐 나가는 동안 화면에 보이는 문자열들. */
export function typingSteps(word: string): string[] {
  const steps: string[] = [];
  let done = "";

  for (const ch of word) {
    if (!isHangul(ch)) {
      done += ch;
      steps.push(done);
      continue;
    }

    const code = ch.charCodeAt(0) - HANGUL_BASE;
    const cho = Math.floor(code / 588);
    const jong = code % 28;
    const prev = done.at(-1);

    // 초성: 앞 글자에 받침이 없으면 입력기는 일단 받침으로 붙인다(도깨비불).
    const prevCode = prev && isHangul(prev) ? prev.charCodeAt(0) - HANGUL_BASE : -1;
    if (prevCode >= 0 && prevCode % 28 === 0 && CHO_TO_JONG[cho] > 0) {
      steps.push(
        done.slice(0, -1) +
          String.fromCharCode(HANGUL_BASE + prevCode + CHO_TO_JONG[cho]),
      );
    } else {
      steps.push(done + CHO[cho]);
    }

    // 초성 + 중성
    if (jong) steps.push(done + String.fromCharCode(ch.charCodeAt(0) - jong));

    done += ch;
    steps.push(done);
  }

  return steps;
}

const TYPE_MS = 75;
const DELETE_MS = 45;
const HOLD_MS = 1900;
const GAP_MS = 280;

export function Typewriter({
  words,
  className,
}: {
  words: string[];
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || words.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let timer: ReturnType<typeof setTimeout>;
    let index = 0;

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, ms);
      });

    let cancelled = false;

    (async () => {
      while (!cancelled) {
        await wait(HOLD_MS);
        // 지울 때는 입력기처럼 음절째 지운다.
        const current = [...words[index]];
        for (let n = current.length - 1; n >= 0 && !cancelled; n--) {
          el.textContent = current.slice(0, n).join("");
          await wait(DELETE_MS);
        }
        await wait(GAP_MS);

        index = (index + 1) % words.length;
        for (const step of typingSteps(words[index])) {
          if (cancelled) return;
          el.textContent = step;
          // 사람이 치는 것처럼 박자를 조금씩 흔든다.
          await wait(TYPE_MS + Math.random() * 50);
        }
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [words]);

  return (
    <span aria-hidden="true" className={className}>
      <span ref={ref}>{words[0]}</span>
      <span className="typewriter-caret" />
    </span>
  );
}
