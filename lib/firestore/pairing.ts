/**
 * 손님 폰 ↔ 매장 관리자 화면 페어링.
 *
 * 여분의 고객용 기기가 없는 매장에서, 손님 폰이 카운터 태블릿의 자리를 대신한다.
 * 손님은 번호만 넣고, **적립은 여전히 점주 기기에서** 일어난다.
 *
 *   손님 폰   `sessions/session_{매장코드}` ← { phone, mode: 'onboarding' }
 *   관리자     onSnapshot으로 받아 적립 시트를 띄움 → 점주가 개수 입력·확인
 *
 * 이 구조라서 웹에 쓰기 권한을 열지 않아도 된다. 웹이 만지는 건 세션 문서 하나뿐이고,
 * 최악의 오남용도 "관리자 화면에 적립 창이 한 번 뜨는 것"에서 끝난다.
 * 앱 쪽 상대편은 KBffee `useNumberInput.ts` / `MainScreen.tsx`의 세션 리스너다.
 */

import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  setDoc,
} from "firebase/firestore";
import { getDb } from "../firebase";
import { normalizePhone } from "./customer";
import type { RecentLog } from "./types";

/** 관리자 화면이 적립용 QR을 띄운 뒤 요청을 받아주는 시간. */
export const QR_WINDOW_MS = 5 * 60 * 1000;

export type GiveRequestResult =
  /** 세션에 실었다. 관리자 화면에 적립 창이 떴을 것 */
  | "ok"
  /** QR을 띄운 지 오래됐다. 사진으로 찍어둔 QR로 나중에 들어온 경우 */
  | "expired"
  /** 먼저 온 손님을 아직 처리 중이다 */
  | "busy"
  /** 매장 코드가 잘못됐다 */
  | "no-store";

function sessionRef(storeCode: string) {
  return doc(getDb(), "sessions", `session_${storeCode}`);
}

function today(): string {
  return new Date().toISOString().split("T")[0];
}

/**
 * 적립 요청을 세션에 싣는다.
 *
 * 트랜잭션인 이유: 세션 문서는 매장당 **하나**다. 카운터 태블릿 한 대만 있을
 * 때는 동시 입력이 물리적으로 불가능했지만, 손님 폰으로 열면 두 사람이 동시에
 * 넣을 수 있다. 읽고-쓰기를 나누면 뒤엣것이 앞엣것을 조용히 덮어써서, 점주는
 * 시트에 뜬 번호가 바뀐 걸 알아채지 못한 채 엉뚱한 사람에게 적립하게 된다.
 */
export async function requestGive(
  storeCode: string,
  rawPhone: string,
): Promise<GiveRequestResult> {
  const phone = normalizePhone(rawPhone);

  return runTransaction(getDb(), async (tx) => {
    const snap = await tx.get(sessionRef(storeCode));
    if (!snap.exists()) return "no-store";

    const data = snap.data() as {
      phone?: string;
      qr_opened_at?: string;
    };

    const openedAt = data.qr_opened_at
      ? new Date(data.qr_opened_at).getTime()
      : 0;
    if (!openedAt || Date.now() - openedAt > QR_WINDOW_MS) return "expired";

    // 앞선 손님이 아직 점주 화면을 잡고 있다. 점주가 시트를 닫으면 비워진다.
    if (data.phone) return "busy";

    tx.update(sessionRef(storeCode), {
      phone,
      mode: "onboarding",
      last_used: today(),
    });
    return "ok";
  });
}

/**
 * 이 번호로 이미 있는 고객 문서 ID. 없으면 null.
 *
 * 앱 `_resolveUserDoc`과 **같은 순서**로 찾는다: 복합 ID(`{번호}_{매장코드}`)를
 * 먼저 보고, 없으면 레거시(번호 단독) 문서를 본다. 순서가 어긋나면 같은 사람이
 * 문서 두 개로 갈라져서, 손님이 매장 태블릿에서 본 값과 웹에서 본 값이 달라진다.
 */
async function findUserDocId(
  storeCode: string,
  phone: string,
): Promise<string | null> {
  const db = getDb();

  const composite = await getDoc(doc(db, "users", `${phone}_${storeCode}`));
  if (composite.exists()) return `${phone}_${storeCode}`;

  const legacy = await getDoc(doc(db, "users", phone));
  if (
    legacy.exists() &&
    (legacy.data() as { store_code?: string }).store_code === storeCode
  ) {
    return phone;
  }
  return null;
}

/** 이 번호로 이미 등록된 고객이 있는지 (약관 동의를 받아야 하는지 판단용) */
export async function customerExists(
  storeCode: string,
  rawPhone: string,
): Promise<boolean> {
  return (await findUserDocId(storeCode, normalizePhone(rawPhone))) !== null;
}

/**
 * 처음 오는 번호면 고객 문서를 만든다. 앱 `useFirestore.addUser`와 같은 모양이어야
 * 한다 — 필드가 하나라도 어긋나면 매장 태블릿에서 본 값과 달라진다.
 * 이미 있으면(레거시 문서 포함) 아무것도 하지 않는다.
 *
 * `consentMethod`는 동의를 누가 받았는지다. 손님이 직접 화면에서 동의하면 없고,
 * 점주 웹에서 직원이 등록하면 'staff_web' — 그 경우 동의는 매장이 받은 것이다.
 *
 * @returns 새로 만들었으면 true, 이미 있었으면 false
 */
export async function ensureCustomer(
  storeCode: string,
  rawPhone: string,
  consentMethod?: "staff_web",
): Promise<boolean> {
  const db = getDb();
  const phone = normalizePhone(rawPhone);
  if (await findUserDocId(storeCode, phone)) return false;

  const compositeId = `${phone}_${storeCode}`;
  const now = new Date().toISOString();

  await setDoc(doc(db, "users", compositeId), {
    last_used: today(),
    created_at: today(),
    level: 0,
    stamps: 0,
    points: 0,
    phase: "americano",
    coupons: {},
    hasRated: false,
    store_code: storeCode,
  });
  await setDoc(doc(db, "terms", compositeId), {
    agreed: true,
    date: now,
    ...(consentMethod ? { method: consentMethod } : {}),
  });
  return true;
}

/** 한 건의 이력을 그 자체로 식별한다. 같은 값이면 새 적립이 아니다. */
export function recentLogKey(log: RecentLog | null): string {
  return log ? `${log.at}|${log.action}|${log.amount}` : "";
}

/**
 * 점주가 적립을 끝냈는지 지켜본다.
 *
 * 세션이 비워지는 것만으로는 "적립됨"과 "점주가 그냥 닫음"을 구별할 수 없어서
 * (앱의 `close()`가 두 경우 모두 리셋한다) 고객 문서를 직접 본다.
 *
 * **잔액 차이로 적립량을 계산하면 안 된다.** 스탬프 모드는 쿠폰이 나올 때 판이
 * 리셋된다 — 8개에서 12개를 적립하면 쿠폰 2장이 나오고 스탬프는 0이 돼서
 * 차이가 -8이 된다. 대신 `recentLogs[0]`(가장 최근 건)이 바뀌었는지를 보고,
 * 적립량은 그 항목의 `amount`를 그대로 쓴다. 쿠폰 획득 문구도 거기 실려 있다.
 *
 * @returns 구독 해제 함수
 */
export async function watchCustomer(
  storeCode: string,
  rawPhone: string,
  onChange: (snapshot: { stamps: number; points: number; latest: RecentLog | null }) => void,
): Promise<() => void> {
  const phone = normalizePhone(rawPhone);
  // 레거시 문서를 쓰는 손님도 있다 — 복합 ID를 고정으로 보면 그 사람은 상태가
  // 영영 안 바뀌는 것처럼 보인다.
  const docId = (await findUserDocId(storeCode, phone)) ?? `${phone}_${storeCode}`;
  return onSnapshot(doc(getDb(), "users", docId), (snap) => {
    if (!snap.exists()) return;
    const data = snap.data() as {
      stamps?: number;
      points?: number;
      recentLogs?: RecentLog[];
    };
    onChange({
      stamps: data.stamps ?? 0,
      points: data.points ?? 0,
      // 앱 `pushRecentLog`가 새 건을 맨 앞에 넣는다.
      latest: data.recentLogs?.[0] ?? null,
    });
  });
}

/** 세션이 지금 붙들고 있는 번호. 비어 있으면 점주가 창을 닫은 것. */
export function watchSessionPhone(
  storeCode: string,
  onPhone: (phone: string) => void,
): () => void {
  return onSnapshot(sessionRef(storeCode), (snap) => {
    if (!snap.exists()) return;
    onPhone((snap.data() as { phone?: string }).phone ?? "");
  });
}

/**
 * 요청을 물린다. 손님이 잘못 넣었거나 그냥 자리를 뜰 때.
 *
 * **내 번호가 아직 걸려 있을 때만** 비운다. 그 사이 점주가 처리를 끝내고 다음
 * 손님이 들어왔다면 그 사람의 요청을 지워버리게 되기 때문이다.
 */
export async function cancelGive(
  storeCode: string,
  rawPhone: string,
): Promise<void> {
  const phone = normalizePhone(rawPhone);
  await runTransaction(getDb(), async (tx) => {
    const snap = await tx.get(sessionRef(storeCode));
    if (!snap.exists()) return;
    if ((snap.data() as { phone?: string }).phone !== phone) return;
    tx.update(sessionRef(storeCode), { phone: "", mode: "waiting" });
  });
}
