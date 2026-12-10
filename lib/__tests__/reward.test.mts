import {
  calcPointsFromAmount,
  isRateEarn,
  parseAmount,
  planEarn,
  planUse,
  pushRecentLog,
  validateRatePct,
} from "../reward";
import { DEFAULT_STORE_CONFIG } from "../firestore/store-config";

let fail = 0;
const eq = (name: string, actual: unknown, expected: unknown) => {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) { fail++; console.log(`❌ ${name}\n   기대 ${e}\n   실제 ${a}`); }
  else console.log(`✅ ${name}`);
};

const manual = { ...DEFAULT_STORE_CONFIG, mode: "point" as const, pointUnit: "P" };
const rate5 = { ...manual, pointEarnMode: "rate" as const, rewardRateBps: 500 };

// 앱 reward.ts와 같은 값이어야 한다
eq("12,000원 × 2% = 240", calcPointsFromAmount(12_000, 200), 240);
eq("버림: 999원 × 2.5% = 24", calcPointsFromAmount(999, 250), 24);
eq("상한 초과 금액은 0", calcPointsFromAmount(10_000_001, 500), 0);
eq("소수 금액은 0", calcPointsFromAmount(100.5, 500), 0);

eq("2.5% → 250bps", validateRatePct("2.5"), { ok: true, bps: 250 });
eq("0% 거부", validateRatePct("0").ok, false);
eq("100% 초과 거부", validateRatePct("101").ok, false);

eq("rate 판정: 포인트+rate+율", isRateEarn(rate5), true);
eq("rate 판정: 율 0이면 직접 입력", isRateEarn({ ...rate5, rewardRateBps: 0 }), false);
eq("rate 판정: 스탬프 모드면 아님", isRateEarn({ ...rate5, mode: "stamp" }), false);

eq("입력 파싱: 쉼표", parseAmount("12,000"), 12000);
eq("입력 파싱: 빈 값", Number.isNaN(parseAmount("")), true);

eq("직접 입력 적립", planEarn(manual, 300), {
  ok: true, points: 300, note: "300P 적립", source: "manual_point",
});
eq("금액 적립", planEarn(rate5, 30_000), {
  ok: true, points: 1500, note: "30,000원 결제 · 1,500P 적립", source: "manual_amount",
  purchaseAmount: 30_000, rewardRateBps: 500,
});
eq("적립 0이면 거부", planEarn(rate5, 10).ok, false);
eq("0 입력 거부", planEarn(manual, 0).ok, false);

eq("사용: 잔액 안", planUse(manual, 1000, 1000), { ok: true, points: 1000, note: "1,000P 사용" });
eq("사용: 잔액 초과 거부", planUse(manual, 999, 1000).ok, false);

const many = Array.from({ length: 10 }, (_, i) => ({ action: "stamp_saved" as const, amount: i, at: `t${i}` }));
const pushed = pushRecentLog(many, { action: "stamp_used", amount: 5, at: "now" });
eq("최근내역: 맨 앞에 추가", pushed[0], { action: "stamp_used", amount: 5, at: "now" });
eq("최근내역: 10개 유지", pushed.length, 10);
eq("최근내역: 없던 문서", pushRecentLog(undefined, { action: "stamp_saved", amount: 1, at: "a" }).length, 1);

if (fail > 0) { console.log(`\n${fail}개 실패`); process.exit(1); }
console.log("\n전부 통과");
