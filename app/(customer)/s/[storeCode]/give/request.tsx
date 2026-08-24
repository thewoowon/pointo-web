"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  formatPhone,
  getStoreForCustomer,
  isValidPhone,
  maskPhone,
  normalizePhone,
} from "@/lib/firestore/customer";
import {
  cancelGive,
  customerExists,
  ensureCustomer,
  recentLogKey,
  requestGive,
  watchCustomer,
  watchSessionPhone,
  type GiveRequestResult,
} from "@/lib/firestore/pairing";
import { ensureCustomerSession } from "@/lib/customer-session";
import type { RecentLog, StoreConfig } from "@/lib/firestore/types";
import { Spinner } from "@/components/ui/spinner";

type Store = { name: string; config: StoreConfig };

type Stage =
  | { k: "input" }
  /** 처음 오는 번호 — 약관 동의를 받아야 고객 문서를 만들 수 있다 */
  | { k: "terms" }
  /** 요청이 관리자 화면에 떴다. 점주가 확인해주기를 기다린다 */
  | { k: "waiting" }
  /** `log`가 null이면 이력을 못 읽은 것 — 숫자 없이 완료만 알린다 */
  | { k: "done"; log: RecentLog | null }
  /** 점주가 적립 없이 창을 닫았다 */
  | { k: "cancelled" }
  | { k: "blocked"; reason: GiveRequestResult };

/**
 * 적립이 반영됐는지는 세션이 아니라 **고객 문서의 최근 이력**으로 판단한다. 앱은
 * 적립을 했든 그냥 닫았든 세션을 똑같이 비우기 때문에(`useGivePoint.close`)
 * 세션만 봐서는 둘을 구별할 수 없다.
 *
 * 다만 두 신호는 거의 동시에 오고 순서가 보장되지 않는다. 세션이 먼저 비면
 * 잠깐 기다렸다가 그래도 새 이력이 없을 때만 "취소"로 본다.
 */
const SETTLE_MS = 2500;

export default function GiveRequest({ storeCode }: { storeCode: string }) {
  const [store, setStore] = useState<Store | null>(null);
  const [storeError, setStoreError] = useState<string | null>(null);

  const [phone, setPhone] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>({ k: "input" });

  // 기준 이력. 리스너의 첫 방출이 기준이고, 그 뒤에 새 건이 얹히면 그게 적립이다.
  // null = 아직 기준을 못 잡음.
  const baseline = useRef<string | null>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await ensureCustomerSession();
        const found = await getStoreForCustomer(storeCode);
        if (!alive) return;
        if (!found) {
          setStoreError("존재하지 않는 매장이에요. QR을 다시 확인해주세요.");
          return;
        }
        setStore(found);
      } catch {
        if (alive) setStoreError("매장 정보를 불러오지 못했어요.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [storeCode]);

  const unit =
    store?.config.mode === "point" ? (store.config.pointUnit ?? "P") : "개";

  /** 세션에 요청을 싣는다. 성공하면 대기 화면으로. */
  const submit = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      await ensureCustomerSession();
      const result = await requestGive(storeCode, phone);
      if (result === "ok") {
        baseline.current = null;
        setStage({ k: "waiting" });
      } else {
        setStage({ k: "blocked", reason: result });
      }
    } catch {
      setError("요청에 실패했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }, [phone, storeCode]);

  /** 번호 제출 — 처음 오는 번호면 약관부터 받는다. */
  const onSubmitPhone = useCallback(async () => {
    if (!isValidPhone(phone)) return;
    setBusy(true);
    setError(null);
    try {
      await ensureCustomerSession();
      const exists = await customerExists(storeCode, phone);
      if (!exists) {
        setStage({ k: "terms" });
        return;
      }
      await submit();
    } catch {
      setError("확인에 실패했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }, [phone, storeCode, submit]);

  const onAgree = useCallback(async () => {
    if (!agreed) return;
    setBusy(true);
    setError(null);
    try {
      await ensureCustomer(storeCode, phone);
      await submit();
    } catch {
      setError("가입에 실패했어요. 잠시 후 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }, [agreed, phone, storeCode, submit]);

  // 대기 중일 때만 지켜본다. 새 이력이 얹히면 완료, 이력 그대로 세션만 비면 취소.
  useEffect(() => {
    if (stage.k !== "waiting") return;
    let alive = true;
    let stopBalance: (() => void) | null = null;

    const settle = () => {
      if (!alive) return;
      setStage({ k: "cancelled" });
    };

    watchCustomer(storeCode, phone, ({ latest }) => {
      if (!alive) return;
      const key = recentLogKey(latest);
      if (baseline.current === null) {
        baseline.current = key;
        return;
      }
      if (key === baseline.current) return;

      if (settleTimer.current) clearTimeout(settleTimer.current);
      setStage({ k: "done", log: latest });
    }).then((stop) => {
      if (!alive) stop();
      else stopBalance = stop;
    });

    const stopSession = watchSessionPhone(storeCode, (held) => {
      if (!alive) return;
      // 아직 내 요청이 걸려 있다. 점주가 창을 열어둔 상태.
      if (held === normalizePhone(phone)) return;
      // 비었다 = 점주가 창을 닫았다. 적립 신호가 곧 따라올 수 있으니 조금 기다린다.
      if (settleTimer.current) clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(settle, SETTLE_MS);
    });

    return () => {
      alive = false;
      stopBalance?.();
      stopSession();
      if (settleTimer.current) clearTimeout(settleTimer.current);
    };
  }, [stage.k, storeCode, phone]);

  const restart = () => {
    baseline.current = null;
    setAgreed(false);
    setError(null);
    setStage({ k: "input" });
  };

  const onCancel = async () => {
    await cancelGive(storeCode, phone).catch(() => {});
    restart();
  };

  if (storeError) {
    return (
      <Centered>
        <p className="text-app-text-mid">{storeError}</p>
      </Centered>
    );
  }

  if (!store) {
    return (
      <Centered>
        <Spinner className="h-6 w-6 text-app-brand" />
      </Centered>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8">
      <header className="mb-8 text-center">
        <p className="text-sm text-app-text-mid">{store.name}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight">
          {stage.k === "done"
            ? stage.log?.action === "stamp_used"
              ? "처리됐어요"
              : "적립됐어요"
            : "적립 요청"}
        </h1>
      </header>

      {stage.k === "input" && (
        <PhoneForm
          phone={phone}
          setPhone={setPhone}
          onSubmit={onSubmitPhone}
          busy={busy}
          error={error}
        />
      )}

      {stage.k === "terms" && (
        <Terms
          phone={phone}
          agreed={agreed}
          setAgreed={setAgreed}
          onSubmit={onAgree}
          onBack={restart}
          busy={busy}
          error={error}
        />
      )}

      {stage.k === "waiting" && (
        <Card>
          <Spinner className="mx-auto h-7 w-7 text-app-brand" />
          <p className="mt-5 text-center text-lg font-semibold text-app-text-high">
            매장 화면으로 전달했어요
          </p>
          <p className="mt-2 text-center text-sm leading-relaxed text-app-text-mid">
            {maskPhone(phone)} 번호로 요청했어요.
            <br />
            사장님이 확인하면 바로 적립돼요. 이 화면을 켜둔 채 기다려주세요.
          </p>
          <button
            type="button"
            onClick={onCancel}
            className="mt-6 w-full rounded-app-sm border border-app-line py-3 text-sm font-medium text-app-text-mid transition hover:bg-app-container"
          >
            요청 취소
          </button>
        </Card>
      )}

      {stage.k === "done" && (
        <Card>
          {stage.log?.action === "stamp_saved" ? (
            <p className="tabular text-center text-4xl font-bold text-app-brand">
              +{stage.log.amount.toLocaleString()}
              <span className="ml-1 text-xl">{unit}</span>
            </p>
          ) : (
            <p className="text-center text-2xl font-bold text-app-brand">
              {stage.log?.action === "stamp_used" ? "사용 완료" : "완료"}
            </p>
          )}
          {/* 쿠폰이 나왔으면 그게 손님한테 제일 중요한 소식이다 */}
          {stage.log?.note && (
            <p className="mt-3 text-center text-sm font-semibold text-app-text-high">
              {stage.log.note}
            </p>
          )}
          <p className="mt-4 text-center text-sm text-app-text-mid">
            {stage.log?.action === "stamp_used"
              ? "처리가 완료됐어요. 감사합니다!"
              : "적립이 완료됐어요. 감사합니다!"}
          </p>
          <Link
            href={`/s/${storeCode}`}
            className="mt-6 block w-full rounded-app-sm bg-app-brand py-3.5 text-center font-semibold text-app-text-on-brand transition hover:bg-app-brand-hover"
          >
            내 적립 현황 보기
          </Link>
        </Card>
      )}

      {stage.k === "cancelled" && (
        <Card>
          <p className="text-center text-lg font-semibold text-app-text-high">
            적립이 완료되지 않았어요
          </p>
          <p className="mt-2 text-center text-sm leading-relaxed text-app-text-mid">
            매장 화면에서 창이 닫혔어요.
            <br />
            사장님께 한 번 더 말씀해주세요.
          </p>
          <RetryButton onClick={restart} />
        </Card>
      )}

      {stage.k === "blocked" && (
        <Card>
          <p className="text-center text-lg font-semibold text-app-text-high">
            {BLOCKED_TITLE[stage.reason]}
          </p>
          <p className="mt-2 whitespace-pre-line text-center text-sm leading-relaxed text-app-text-mid">
            {BLOCKED_BODY[stage.reason]}
          </p>
          {stage.reason !== "no-store" && <RetryButton onClick={restart} />}
        </Card>
      )}

      <footer className="mt-auto pt-10 text-center text-xs leading-relaxed text-app-text-low">
        적립은 매장 사장님이 확인한 뒤에 이뤄져요.
        <br />
        이 화면에서는 요청만 보냅니다.
      </footer>
    </div>
  );
}

const BLOCKED_TITLE: Record<GiveRequestResult, string> = {
  ok: "",
  expired: "QR이 만료됐어요",
  busy: "잠시만 기다려주세요",
  "no-store": "매장을 찾을 수 없어요",
};

const BLOCKED_BODY: Record<GiveRequestResult, string> = {
  ok: "",
  expired:
    "매장 화면에 QR을 다시 띄워달라고 말씀해주세요.\n보안을 위해 잠깐 동안만 열려 있어요.",
  busy: "먼저 오신 손님을 처리하고 있어요.\n끝나면 다시 시도해주세요.",
  "no-store": "QR을 다시 확인해주세요.",
};

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-6 text-center">
      {children}
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-app-lg bg-app-bg p-6 shadow-sm">{children}</div>
  );
}

function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-6 w-full rounded-app-sm bg-app-brand py-3.5 font-semibold text-app-text-on-brand transition hover:bg-app-brand-hover"
    >
      다시 시도
    </button>
  );
}

function PhoneForm({
  phone,
  setPhone,
  onSubmit,
  busy,
  error,
}: {
  phone: string;
  setPhone: (v: string) => void;
  onSubmit: () => void;
  busy: boolean;
  error: string | null;
}) {
  const valid = isValidPhone(phone);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="rounded-app-lg bg-app-bg p-6 shadow-sm"
    >
      <label htmlFor="phone" className="block text-sm text-app-text-mid">
        전화번호를 입력해주세요
      </label>
      <input
        id="phone"
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        placeholder="010-0000-0000"
        // 화면에는 하이픈이 보이지만 상태에는 숫자만 담는다. 검증·조회가 한 가지
        // 표현만 다루게 해서 "왜 안 찾아지지" 류의 버그를 없앤다.
        value={formatPhone(phone)}
        onChange={(e) => setPhone(normalizePhone(e.target.value).slice(0, 11))}
        className="tabular mt-2 w-full rounded-app-sm border border-app-line px-4 py-3 text-lg outline-none transition focus:border-app-brand"
      />

      {error && <p className="mt-3 text-sm text-app-text-warning">{error}</p>}

      <button
        type="submit"
        disabled={!valid || busy}
        className="mt-5 w-full rounded-app-sm bg-app-brand py-3.5 font-semibold text-app-text-on-brand transition hover:bg-app-brand-hover disabled:bg-app-disabled disabled:text-app-text-low"
      >
        {busy ? "요청 중…" : "적립 요청하기"}
      </button>
    </form>
  );
}

/**
 * 처음 오는 번호의 약관 동의. 앱 고객화면(TermsScreen)이 받는 것과 같은 동의이고,
 * 같은 자리(`terms/{문서ID}`)에 기록된다.
 */
function Terms({
  phone,
  agreed,
  setAgreed,
  onSubmit,
  onBack,
  busy,
  error,
}: {
  phone: string;
  agreed: boolean;
  setAgreed: (v: boolean) => void;
  onSubmit: () => void;
  onBack: () => void;
  busy: boolean;
  error: string | null;
}) {
  return (
    <div className="rounded-app-lg bg-app-bg p-6 shadow-sm">
      <p className="text-lg font-semibold text-app-text-high">
        처음 오셨네요!
      </p>
      <p className="mt-2 text-sm leading-relaxed text-app-text-mid">
        {formatPhone(phone)} 번호로 적립을 시작할게요. 적립 내역을 남기려면
        전화번호를 저장해야 해요.
      </p>

      <label className="mt-5 flex items-start gap-2.5 text-sm text-app-text-high">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="mt-0.5 h-4 w-4 accent-app-brand"
        />
        <span>
          개인정보 수집·이용에 동의합니다.{" "}
          <Link
            href="/privacy"
            target="_blank"
            className="underline underline-offset-2"
          >
            내용 보기
          </Link>
        </span>
      </label>

      {error && <p className="mt-3 text-sm text-app-text-warning">{error}</p>}

      <button
        type="button"
        onClick={onSubmit}
        disabled={!agreed || busy}
        className="mt-5 w-full rounded-app-sm bg-app-brand py-3.5 font-semibold text-app-text-on-brand transition hover:bg-app-brand-hover disabled:bg-app-disabled disabled:text-app-text-low"
      >
        {busy ? "요청 중…" : "동의하고 적립 요청"}
      </button>
      <button
        type="button"
        onClick={onBack}
        className="mt-2.5 w-full py-2 text-sm text-app-text-low"
      >
        번호 다시 입력
      </button>
    </div>
  );
}
