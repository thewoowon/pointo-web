"use client";

import { useState } from "react";
import { ensureCustomer } from "@/lib/firestore/pairing";
import { formatPhone } from "@/lib/firestore/customer";
import type { CustomerHit } from "@/lib/firestore/users";
import { Spinner } from "@/components/ui/spinner";

/**
 * 점주 웹에서 새 고객 등록.
 *
 * 앱은 손님이 매장 태블릿에서 직접 번호를 넣고 약관에 동의해야 가입된다.
 * 손님용 화면이 없는 매장(접수 데스크 PC만 쓰는 병원 등)은 그 경로가 없어서,
 * 직원이 번호로 등록하고 **동의는 매장이 받았다는 확인**을 남긴다
 * (`terms.method = 'staff_web'`). 체크 없이는 등록 버튼이 안 눌린다.
 */
export function RegisterCustomer({
  storeCode,
  phone,
  onRegistered,
  onAlreadyExists,
}: {
  storeCode: string;
  /** 숫자만, 유효성 검사를 통과한 번호 */
  phone: string;
  onRegistered: (customer: CustomerHit) => void;
  /** 목록엔 없었는데 서버엔 있던 경우(다른 기기에서 방금 가입 등) */
  onAlreadyExists: () => void;
}) {
  const [consented, setConsented] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const register = async () => {
    if (!consented || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await ensureCustomer(storeCode, phone, "staff_web");
      if (!created) {
        onAlreadyExists();
        return;
      }
      const today = new Date().toISOString().split("T")[0];
      onRegistered({
        phone,
        last_used: today,
        created_at: today,
        level: 0,
        stamps: 0,
        points: 0,
        phase: "americano",
        coupons: {},
        hasRated: false,
        store_code: storeCode,
      });
    } catch (e) {
      console.error("[register-customer] 등록 실패:", e);
      setError("등록하지 못했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-app-md border border-app-line px-5 py-5">
      <p className="text-sm text-app-text-mid">등록되지 않은 번호예요</p>
      <p className="tabular mt-1 text-lg font-bold">{formatPhone(phone)}</p>

      <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm text-app-text-high">
        <input
          type="checkbox"
          checked={consented}
          onChange={(e) => setConsented(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-app-brand"
        />
        <span>
          고객에게 포인트 적립을 위한 전화번호 수집·이용 동의를 받았어요
        </span>
      </label>

      <button
        type="button"
        onClick={register}
        disabled={!consented || submitting}
        className="mt-4 flex h-11 w-full items-center justify-center rounded-app-sm bg-app-brand text-sm font-semibold text-app-text-on-brand transition hover:bg-app-brand-hover disabled:opacity-50"
      >
        {submitting ? <Spinner className="h-5 w-5" /> : "새 고객으로 등록"}
      </button>

      {error ? <p className="mt-2 text-sm text-app-text-warning">{error}</p> : null}
    </div>
  );
}
