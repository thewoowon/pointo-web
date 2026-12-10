"use client";

import { useState } from "react";
import { FirebaseError } from "firebase/app";
import {
  earnPoints,
  LedgerError,
  redeemPoints,
  type LedgerResult,
} from "@/lib/firestore/point-ledger";
import type { StoreConfig } from "@/lib/firestore/types";
import { bpsToPctLabel, isRateEarn, parseAmount, planEarn } from "@/lib/reward";
import { Spinner } from "@/components/ui/spinner";

type Action = "earn" | "use";

/**
 * 고객 상세의 적립·사용 패널 — 앱 GivePointSheet(포인트 모드)의 웹 버전.
 *
 * 접수 데스크 PC를 전제로 키보드만으로 끝나게 만든다: 금액 입력 → Enter.
 * 미리보기는 저장과 같은 `planEarn`을 통과하므로 보이는 값이 곧 쌓이는 값이다.
 */
export function PointGivePanel({
  storeCode,
  phone,
  config,
  balance,
  onDone,
}: {
  storeCode: string;
  phone: string;
  config: StoreConfig;
  balance: number;
  onDone: (result: LedgerResult) => void;
}) {
  const [action, setAction] = useState<Action>("earn");
  const [raw, setRaw] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(
    null,
  );

  const rate = isRateEarn(config);
  const unit = config.pointUnit;
  const entered = parseAmount(raw);
  const hasInput = !Number.isNaN(entered);

  const earnPreview = action === "earn" && rate && hasInput ? planEarn(config, entered) : null;

  const inputLabel =
    action === "use" ? "사용할 포인트" : rate ? "결제 금액" : "적립할 포인트";
  const inputSuffix = action === "earn" && rate ? "원" : unit;

  const switchAction = (next: Action) => {
    setAction(next);
    setRaw("");
    setMessage(null);
  };

  const submit = async () => {
    // 중복 제출 방지. 트랜잭션이 잔액은 지켜주지만, 두 번 누르면 두 건이 맞게 쌓인다.
    if (submitting || !hasInput) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const result =
        action === "earn"
          ? await earnPoints(storeCode, phone, config, entered)
          : await redeemPoints(storeCode, phone, config, entered);
      setRaw("");
      setMessage({
        tone: "ok",
        text: `${result.note} · 잔액 ${result.points.toLocaleString()}${unit}`,
      });
      onDone(result);
    } catch (e) {
      if (e instanceof LedgerError) {
        setMessage({ tone: "error", text: e.message });
      } else {
        console.error("[point-give] 처리 실패:", e);
        const denied = e instanceof FirebaseError && e.code === "permission-denied";
        setMessage({
          tone: "error",
          text: denied
            ? "권한이 없어 처리하지 못했어요. 다시 로그인해주세요."
            : "처리하지 못했어요. 인터넷 연결을 확인하고 다시 시도해주세요.",
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border-b border-app-line px-5 py-5">
      <div role="tablist" aria-label="적립 또는 사용" className="grid grid-cols-2 gap-2">
        {(
          [
            { value: "earn", label: "적립" },
            { value: "use", label: "사용" },
          ] as const
        ).map((tab) => {
          const active = tab.value === action;
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchAction(tab.value)}
              className={`h-10 rounded-app-sm border text-sm font-semibold transition ${
                active
                  ? tab.value === "earn"
                    ? "border-app-earn-fg bg-app-earn-bg text-app-earn-fg"
                    : "border-app-use-fg bg-app-use-bg text-app-use-fg"
                  : "border-app-line text-app-text-mid hover:bg-app-container"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label htmlFor="point-give-input" className="text-sm text-app-text-mid">
          {inputLabel}
          {action === "earn" && rate ? (
            <span className="ml-1 text-app-text-low">
              (적립률 {bpsToPctLabel(config.rewardRateBps ?? 0)}%)
            </span>
          ) : null}
        </label>
        <div className="mt-1.5 flex gap-2">
          <div className="relative flex-1">
            <input
              id="point-give-input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              autoFocus
              value={hasInput ? entered.toLocaleString() : ""}
              onChange={(e) => {
                // 9자리(억 단위)에서 자른다. 그 이상은 오타이고, 정수 정밀도도 지킨다.
                setRaw(e.target.value.replace(/[^0-9]/g, "").slice(0, 9));
                setMessage(null);
              }}
              placeholder="0"
              className="tabular h-12 w-full rounded-app-sm border border-app-line pl-4 pr-10 text-right text-lg font-semibold outline-none transition focus:border-app-brand"
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-app-text-low">
              {inputSuffix}
            </span>
          </div>
          <button
            type="submit"
            disabled={!hasInput || submitting || (earnPreview !== null && !earnPreview.ok)}
            className="flex h-12 min-w-24 items-center justify-center rounded-app-sm bg-app-brand px-5 text-sm font-semibold text-app-text-on-brand transition hover:bg-app-brand-hover disabled:opacity-50"
          >
            {submitting ? <Spinner className="h-5 w-5" /> : action === "earn" ? "적립" : "사용"}
          </button>
        </div>

        <p className="mt-2 min-h-5 text-sm" aria-live="polite">
          {message ? (
            <span
              className={
                message.tone === "error" ? "text-app-text-warning" : "text-app-text-mid"
              }
            >
              {message.text}
            </span>
          ) : earnPreview ? (
            earnPreview.ok ? (
              <span className="text-app-text-mid">
                <span className="tabular font-semibold text-app-earn-fg">
                  {earnPreview.points.toLocaleString()}
                  {unit}
                </span>{" "}
                적립돼요
              </span>
            ) : (
              <span className="text-app-text-warning">{earnPreview.message}</span>
            )
          ) : action === "use" ? (
            <span className="text-app-text-low">
              사용 가능 {balance.toLocaleString()}
              {unit}
            </span>
          ) : null}
        </p>
      </form>
    </div>
  );
}
