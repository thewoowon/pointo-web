/**
 * 점주 웹에서 포인트 적립·사용.
 *
 * 앱 `useGivePoint`의 포인트 모드와 **같은 문서 모양**으로 쓴다 — users의
 * `points`·`last_used`·`recentLogs`, logs의 `mode`·`source`·`purchase_amount`.
 * 하나라도 어긋나면 통계·고객 조회·키오스크가 웹에서 처리한 건을 다르게 보인다.
 *
 * 앱과 다른 점은 **트랜잭션**이다. 앱은 화면에 읽어둔 잔액으로 새 값을 계산해
 * 덮어써서, 두 기기가 같은 고객을 동시에 처리하면 한 건이 사라질 수 있다.
 * 접수 데스크 PC와 매장 앱이 같이 돌 수 있으니 여기서는 저장 직전에 잔액을
 * 다시 읽고, 고객 문서와 로그를 한 번에 쓴다(로그만 빠지는 일도 없다).
 *
 * 보안: 점주가 로그인한 세션에서만 부른다. 규칙상 권한은 앱의 점주 화면과 같다
 * — 손님 웹(익명 세션)에는 이 경로를 열지 않는다. 손님 쪽 적립은 점주 기기가
 * 쓰는 페어링(`pairing.ts`)으로만 한다.
 */

import {
  collection,
  doc,
  runTransaction,
  Timestamp,
  type DocumentReference,
  type Transaction,
} from "firebase/firestore";
import { getDb } from "../firebase";
import { planEarn, planUse, pushRecentLog } from "../reward";
import { pointsOf } from "./users";
import type { StoreConfig, User } from "./types";

export class LedgerError extends Error {}

export interface LedgerResult {
  /** 처리 후 잔액 */
  points: number;
  /** 이번에 쌓이거나 빠진 포인트 */
  amount: number;
  note: string;
  /** 처리 후 recentLogs — 화면 목록을 다시 읽지 않고 갱신하려고 돌려준다 */
  recentLogs: User["recentLogs"];
  lastUsed: string;
}

/** 앱과 같은 규칙(`toISOString().split('T')[0]`)이다. UTC 날짜라는 점까지 같다. */
function today(): string {
  return new Date().toISOString().split("T")[0];
}

/**
 * 트랜잭션 안에서 고객 문서를 찾는다. 앱 `_resolveUserDoc`과 같은 순서 —
 * 복합 ID 먼저, 없으면 레거시(번호 단독)인데 `store_code`가 맞을 때만.
 */
async function getCustomerInTx(
  tx: Transaction,
  storeCode: string,
  phone: string,
): Promise<{ ref: DocumentReference; data: User }> {
  const db = getDb();
  const compositeRef = doc(db, "users", `${phone}_${storeCode}`);
  const composite = await tx.get(compositeRef);
  if (composite.exists()) return { ref: compositeRef, data: composite.data() as User };

  const legacyRef = doc(db, "users", phone);
  const legacy = await tx.get(legacyRef);
  if (legacy.exists() && (legacy.data() as User).store_code === storeCode) {
    return { ref: legacyRef, data: legacy.data() as User };
  }
  throw new LedgerError("등록되지 않은 고객이에요. 먼저 고객을 등록해주세요.");
}

function assertPointMode(config: StoreConfig) {
  // 스탬프 모드의 적립은 쿠폰 발급·레벨이 얽혀 있어 웹으로 옮기지 않았다.
  if (config.mode !== "point") {
    throw new LedgerError("웹 적립은 포인트 모드 매장에서만 쓸 수 있어요.");
  }
}

/** 적립. rate 모드면 `entered`는 결제 금액, 아니면 포인트. */
export async function earnPoints(
  storeCode: string,
  phone: string,
  config: StoreConfig,
  entered: number,
): Promise<LedgerResult> {
  assertPointMode(config);
  const plan = planEarn(config, entered);
  if (!plan.ok) throw new LedgerError(plan.message);

  const db = getDb();
  return runTransaction(db, async (tx) => {
    const { ref, data } = await getCustomerInTx(tx, storeCode, phone);
    const newPoints = pointsOf(data) + plan.points;
    const recentLogs = pushRecentLog(data.recentLogs, {
      action: "stamp_saved",
      amount: plan.points,
    });
    const lastUsed = today();

    tx.update(ref, { points: newPoints, last_used: lastUsed, recentLogs });
    tx.set(doc(collection(db, "logs")), {
      action: "stamp_saved",
      phone_number: phone,
      stamp: plan.points,
      timestamp: Timestamp.now(),
      note: plan.note,
      store_code: storeCode,
      user_level: data.level ?? 0,
      mode: "point",
      source: plan.source,
      channel: "web",
      ...(plan.purchaseAmount !== undefined
        ? { purchase_amount: plan.purchaseAmount, reward_rate_bps: plan.rewardRateBps }
        : {}),
    });

    return { points: newPoints, amount: plan.points, note: plan.note, recentLogs, lastUsed };
  });
}

/** 사용. 잔액 검증은 트랜잭션 안에서 읽은 값으로 한다 — 화면 잔액은 낡았을 수 있다. */
export async function redeemPoints(
  storeCode: string,
  phone: string,
  config: StoreConfig,
  entered: number,
): Promise<LedgerResult> {
  assertPointMode(config);

  const db = getDb();
  return runTransaction(db, async (tx) => {
    const { ref, data } = await getCustomerInTx(tx, storeCode, phone);
    const balance = pointsOf(data);
    const plan = planUse(config, balance, entered);
    if (!plan.ok) throw new LedgerError(plan.message);

    const newPoints = balance - plan.points;
    const recentLogs = pushRecentLog(data.recentLogs, {
      action: "stamp_used",
      amount: plan.points,
    });
    const lastUsed = today();

    tx.update(ref, { points: newPoints, last_used: lastUsed, recentLogs });
    tx.set(doc(collection(db, "logs")), {
      action: "stamp_used",
      phone_number: phone,
      stamp: plan.points,
      timestamp: Timestamp.now(),
      note: plan.note,
      store_code: storeCode,
      user_level: data.level ?? 0,
      mode: "point",
      source: "manual_point",
      channel: "web",
    });

    return { points: newPoints, amount: plan.points, note: plan.note, recentLogs, lastUsed };
  });
}
