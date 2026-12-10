/**
 * 포인트 적립·사용 계산.
 *
 * 앱 `src/utils/reward.ts` + `useGivePoint`의 검증 규칙을 옮겼다. **앱과 같은
 * 값을 내야 한다.** 같은 결제 금액을 앱에서 넣었을 때와 웹에서 넣었을 때
 * 적립액이 다르면 점주가 둘 중 하나를 못 믿게 된다.
 *
 * Firestore를 모르는 순수 함수만 둔다 — 미리보기(입력 중)와 실제 저장이 같은
 * 함수를 통과해야 두 값이 갈라지지 않고, 테스트도 여기서 끝난다.
 */

import type { RecentLog, StoreConfig } from "./firestore/types";

/** 적립률 상한 = 100.00%. basis point 단위. */
export const MAX_RATE_BPS = 10_000;

/** 한 건에 입력 가능한 최대 결제 금액. 오타(0 하나 더)를 막는 현실적인 상한. */
export const MAX_PURCHASE_AMOUNT = 10_000_000;

/** 고객 문서에 비정규화해 두는 최근 이력 개수. 앱 `RECENT_LOG_LIMIT`과 같다. */
export const RECENT_LOG_LIMIT = 10;

/** 2.5 → 250. 부동소수 오차를 피하려고 적립률은 bps 정수로 저장한다. */
export const pctToBps = (pct: number): number => Math.round(pct * 100);

/** 200 → "2", 250 → "2.5" */
export const bpsToPctLabel = (bps: number): string => {
  const pct = bps / 100;
  return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
};

/**
 * 결제 금액 × 적립률 → 적립 포인트. 버림이다(앱과 같음).
 * 입력이 이상하면 0 — 호출부가 "적립할 게 없음"으로 처리한다.
 */
export const calcPointsFromAmount = (amountKrw: number, rateBps: number): number => {
  if (!Number.isInteger(amountKrw) || amountKrw <= 0) return 0;
  if (amountKrw > MAX_PURCHASE_AMOUNT) return 0;
  if (!Number.isInteger(rateBps) || rateBps <= 0 || rateBps > MAX_RATE_BPS) return 0;
  return Math.floor((amountKrw * rateBps) / MAX_RATE_BPS);
};

/** 설정 화면의 적립률 문자열 검증. 앱 `validateRatePct`와 같은 문구. */
export const validateRatePct = (
  raw: string,
): { ok: true; bps: number } | { ok: false; message: string } => {
  const pct = Number.parseFloat(raw);
  if (Number.isNaN(pct)) return { ok: false, message: "적립률을 숫자로 입력해주세요." };
  if (pct <= 0) return { ok: false, message: "적립률은 0보다 커야 합니다." };
  if (pct > 100) return { ok: false, message: "적립률은 100%를 넘을 수 없습니다." };
  const bps = pctToBps(pct);
  if (bps <= 0) return { ok: false, message: "적립률은 0.01% 이상이어야 합니다." };
  return { ok: true, bps };
};

/** 이 매장이 결제 금액으로 적립하는가. 앱 `isRateEarn`과 같은 조건. */
export function isRateEarn(config: StoreConfig): boolean {
  return (
    config.mode === "point" &&
    config.pointEarnMode === "rate" &&
    (config.rewardRateBps ?? 0) > 0
  );
}

/** "12,000" 같은 입력에서 숫자만. 비었으면 NaN. */
export function parseAmount(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, "");
  return digits.length === 0 ? Number.NaN : Number.parseInt(digits, 10);
}

export type EarnPlan =
  | {
      ok: true;
      /** 실제로 쌓일 포인트 */
      points: number;
      note: string;
      source: "manual_amount" | "manual_point";
      /** rate 모드에서만. 적립률이 나중에 바뀌어도 이 건의 계산을 복원할 수 있게 남긴다 */
      purchaseAmount?: number;
      rewardRateBps?: number;
    }
  | { ok: false; message: string };

/**
 * 입력값 하나로 적립 내용을 정한다. rate 모드에선 입력값이 **결제 금액**,
 * 아니면 포인트 그 자체다.
 */
export function planEarn(config: StoreConfig, entered: number): EarnPlan {
  const rate = isRateEarn(config);
  const unit = config.pointUnit;

  if (!Number.isInteger(entered) || entered < 1) {
    return {
      ok: false,
      message: rate ? "결제 금액을 1원 이상 입력해주세요." : "적립할 포인트를 1 이상 입력해주세요.",
    };
  }

  if (!rate) {
    return {
      ok: true,
      points: entered,
      note: `${entered.toLocaleString()}${unit} 적립`,
      source: "manual_point",
    };
  }

  if (entered > MAX_PURCHASE_AMOUNT) {
    return {
      ok: false,
      message: `결제 금액은 ${MAX_PURCHASE_AMOUNT.toLocaleString()}원까지 입력할 수 있어요.`,
    };
  }

  const bps = config.rewardRateBps ?? 0;
  const points = calcPointsFromAmount(entered, bps);
  // 100원 × 0.5% 같은 경우. 조용히 0을 적립하면 사장님이 시스템을 못 믿는다.
  if (points < 1) {
    return { ok: false, message: "결제 금액이 적어 적립될 포인트가 없어요." };
  }

  return {
    ok: true,
    points,
    note: `${entered.toLocaleString()}원 결제 · ${points.toLocaleString()}${unit} 적립`,
    source: "manual_amount",
    purchaseAmount: entered,
    rewardRateBps: bps,
  };
}

export type UsePlan = { ok: true; points: number; note: string } | { ok: false; message: string };

/** 사용. 잔액은 **저장 직전에 읽은 값**을 넘겨야 한다(트랜잭션 안에서). */
export function planUse(config: StoreConfig, balance: number, entered: number): UsePlan {
  if (!Number.isInteger(entered) || entered < 1) {
    return { ok: false, message: "사용할 포인트를 1 이상 입력해주세요." };
  }
  if (entered > balance) {
    return {
      ok: false,
      message: `보유 포인트(${balance.toLocaleString()}${config.pointUnit})보다 많이 사용할 수 없어요.`,
    };
  }
  return { ok: true, points: entered, note: `${entered.toLocaleString()}${config.pointUnit} 사용` };
}

/** 최신 건을 맨 앞에 넣고 개수를 자른다. 앱 `pushRecentLog`와 같은 모양. */
export function pushRecentLog(
  existing: RecentLog[] | undefined,
  entry: Omit<RecentLog, "at"> & { at?: string },
): RecentLog[] {
  const next: RecentLog = {
    action: entry.action,
    amount: entry.amount,
    at: entry.at ?? new Date().toISOString(),
    ...(entry.note ? { note: entry.note } : {}),
  };
  return [next, ...(Array.isArray(existing) ? existing : [])].slice(0, RECENT_LOG_LIMIT);
}
