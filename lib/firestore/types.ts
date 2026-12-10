/**
 * Firestore 도메인 타입.
 *
 * RN 앱(레포 KBffee)의 `index.d.ts`와 **같은 컬렉션을 공유**한다.
 * 한쪽만 바꾸면 두 클라이언트가 어긋나므로 함께 고칠 것.
 */

export interface CouponType {
  id: string;
  name: string;
  description: string;
}

export interface PointPreset {
  id: string;
  name: string;
  points: number;
}

export interface LevelTier {
  maxLevel: number;
  emoji: string;
  name: string;
  color: string;
  bgColor: string;
}

export interface StoreConfig {
  /** 'stamp' = 스탬프 카드 모델, 'point' = 포인트(적립금) 모델 */
  mode: "stamp" | "point";
  // 스탬프 모드 전용
  stampsPerCoupon: number;
  couponTypes: CouponType[];
  couponSequence: string[];
  levelIncrementOn: string;
  // 포인트 모드 전용
  pointPresets: PointPreset[];
  pointUnit: string;
  /**
   * 'rate' = 결제 금액 × 적립률, 'manual'(또는 없음) = 포인트 직접 입력.
   * 앱 3.7.0에서 생겼다. 웹 설정 저장은 `...initial`로 이 값을 보존한다.
   */
  pointEarnMode?: "manual" | "rate";
  /** 적립률(basis point). 250 = 2.5% */
  rewardRateBps?: number;
  /** 쿠폰 유효기간 (일). 0이면 무기한 */
  couponExpiryDays: number;
  // 공통
  levelTiers: LevelTier[];
  sessionTimeoutSeconds: number;
  idleTimeoutMs: number;
  welcomeLines: string[];
  guideLines: string[];
  companyName: string;
  contactEmail: string;
}

export interface Store {
  last_logged: string;
  name?: string;
  ownerPhone?: string;
  createdAt?: string;
  status?: "pending" | "approved";
  config?: StoreConfig;
  /** 계정에 연결된 경우의 소유자 Firebase uid */
  ownerId?: string;
}

/** 점주 계정. `owners/{Firebase uid}` */
export interface Owner {
  email: string;
  createdAt: string;
  storeCodes: string[];
  slotLimit: number;
  subscription?: {
    status: "active" | "expired" | "none";
    productId?: string;
    expiresAt?: string;
  } | null;
  /** 'pending_deletion'이면 30일 유예 중 — 매장 접근을 막는다 */
  accountStatus?: "active" | "pending_deletion";
  deletedAt?: string | null;
  /** 이전 전 제공자 id (마이그레이션된 계정에만) */
  legacyUid?: string;
  migratedAt?: string;
  /** 레거시 문서에만 남는 표식 */
  migratedTo?: string;
}

/**
 * 고객 화면 "최근내역"용 이력 한 줄. `logs` 컬렉션과 별개로 users 문서에
 * 비정규화해 둔다 — logs 읽기는 점주 전용(firestore.rules)이라 익명 세션인
 * 키오스크·고객 웹이 조회할 수 없기 때문이다.
 */
export interface RecentLog {
  action: "stamp_saved" | "stamp_used";
  /** 포인트 모드=포인트 수, 스탬프 모드=스탬프 수(쿠폰 사용이면 장수) */
  amount: number;
  /** 발생 시각 (ISO 8601) */
  at: string;
  /** 표시용 부가 설명. 쿠폰 사용이면 '아메리카노 쿠폰 1장' 같은 문구 */
  note?: string;
}

export interface User {
  last_used: string;
  level: number;
  /**
   * 스탬프 모드의 현재 판에 찍힌 스탬프 수. **스탬프 모드 전용 필드다.**
   * 포인트 잔액은 `points`에 있다 — 예전엔 두 모드가 이 필드 하나를 공유해서,
   * 포인트 매장이 스탬프 모드로 바뀌면 앱의 `stamps % stampsPerCoupon`이
   * 34만 포인트를 한 자리로 잘라버렸다.
   */
  stamps: number;
  /**
   * 포인트 모드의 적립금 잔액. **포인트 모드 전용 필드다.**
   * 백필(앱 레포 scripts/migrate-points-field.mjs) 전 문서엔 없을 수 있어
   * 읽을 땐 `pointsOf()`를 쓴다.
   */
  points?: number;
  phase: string;
  coupons: Record<string, number>;
  couponIssuedAt?: Record<string, string[]>;
  /** 최근 적립/사용 이력 (최신순). 없으면 아직 한 번도 안 쌓인 문서 */
  recentLogs?: RecentLog[];
  hasRated?: boolean | null;
  created_at?: string;
  store_code?: string;
}

export interface Log {
  id?: string;
  action: "stamp_saved" | "stamp_used";
  phone_number: string;
  timestamp: Date;
  stamp: number;
  note: string;
  store_code?: string;
  user_level?: number;
  coupons_issued?: number;
  /**
   * 기록 시점의 매장 운영 모드. `stamp`면 `stamp` 필드가 스탬프 개수,
   * `point`면 포인트 금액 — 같은 필드에 단위가 다른 값이 들어간다.
   * 모드를 바꾼 매장은 두 단위가 섞이므로 집계는 로그마다 이 값을 봐야 한다.
   * 없는 로그는 이 필드가 생기기 전 기록이라 매장의 현재 모드로 봐도 된다.
   */
  mode?: "stamp" | "point";
  /** 적립 경로. 포인트 모드는 manual_amount(결제 금액) / manual_point(직접 입력) */
  source?: string;
  /** rate 적립일 때 결제 금액과 그때의 적립률 */
  purchase_amount?: number;
  reward_rate_bps?: number;
  /** 'web'이면 점주 웹 대시보드에서 처리한 건. 없으면 앱 */
  channel?: "web";
}

/** 스위처에 뿌릴 매장 요약 */
export interface StoreSummary {
  storeCode: string;
  name: string;
}

/** 이메일 계정당 기본 스토어 슬롯 수. 구독 시 확장 */
export const DEFAULT_SLOT_LIMIT = 3;
export const SUBSCRIBED_SLOT_LIMIT = 10;
