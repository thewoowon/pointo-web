import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import type { CSSProperties } from "react";

import { LogoSymbol } from "@/components/brand/logo";
import { JsonLd } from "@/components/json-ld";
import { AppStoreButton, ContactButton } from "@/components/marketing/cta";
import { Testimonials } from "@/components/marketing/testimonials";
import { CountUp } from "@/components/motion/count-up";
import { Typewriter } from "@/components/motion/typewriter";
import { industries } from "@/content/industries";
import { stats } from "@/content/stats";
import {
  graph,
  organizationSchema,
  softwareApplicationSchema,
  websiteSchema,
} from "@/lib/seo/schema";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  // 루트 레이아웃의 title/description을 그대로 쓰되, canonical만 붙인다.
  // 없으면 utm 파라미터가 달린 주소가 별도 페이지로 색인된다.
  alternates: { canonical: absoluteUrl("/") },
};

/**
 * 랜딩(hellopointo.com).
 *
 * 이 페이지의 이미지는 전부 `public/screenshot/`의 파생본이다. App Store
 * 스크린샷에서 상단 카피를 잘라내고 개인정보를 가린 것으로, **배경색이 우리
 * 토큰과 같다**(스탬프 화면=브랜드 블루, 나머지=container 회색). 그래서
 * 이미지를 놓을 때는 섹션 배경을 반드시 맞춰야 한다. 배경이 어긋나면 이미지
 * 주위에 네모난 자국이 그대로 드러난다.
 * 자세한 건 scripts/crop-screenshots.py 참고.
 */

export default function Home() {
  return (
    <main className="flex-1">
      <JsonLd
        data={graph(
          organizationSchema(),
          websiteSchema(),
          softwareApplicationSchema(),
        )}
      />
      <Hero />
      <StoresBand />
      <PaperVsPointo />
      <Features />
      <Industries />
      <Testimonials />
      <HowItWorks />
      <ClosingCta />
    </main>
  );
}

/* ────────────────────────────────────────────────────────────────────────
   히어로
   ──────────────────────────────────────────────────────────────────────── */

/** 등장 순서를 CSS 변수로 넘긴다(globals.css의 `.enter`). */
const delay = (seconds: number) =>
  ({ "--enter-delay": `${seconds}s` }) as CSSProperties;

/*
 * 히어로에서 타자로 돌아가는 업종. **실제로 손님이 있는 매장의 업종만** 쓴다
 * (2026-12-01 매장 목록 기준). "학원"처럼 아직 한 곳도 없는 업종을 넣으면
 * "어디서요?"라는 질문에 답할 수 없다.
 */
const TYPED_INDUSTRIES = [
  "카페",
  "볼링장",
  "곰탕집",
  "미용실",
  "네일샵",
  "안경원",
  "베이커리",
  "보드게임카페",
];

function Hero() {
  return (
    // 스크린샷 배경이 정확히 이 파랑이라 폰이 배경에서 솟은 것처럼 이어진다.
    <section className="relative overflow-hidden bg-primary text-white">
      {/* 배경 장식 — 로고의 꽃이 천천히 돌고, 위성 점 몇 개가 떠다닌다. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <LogoSymbol
          spin
          className="absolute -right-48 -top-48 w-[380px] text-white/[0.07] sm:-right-40 sm:-top-40 sm:w-[560px] lg:-right-24 lg:-top-48 lg:w-[640px] lg:text-white/[0.08]"
        />
        <span className="drift absolute left-[6%] top-[14%] size-3 rounded-full bg-white/20" />
        <span
          className="drift absolute left-[44%] top-[58%] hidden size-2 rounded-full bg-white/25 lg:block"
          style={{ "--drift-duration": "7s" } as CSSProperties}
        />
        <span
          className="drift absolute bottom-[22%] right-[8%] size-4 rounded-full bg-white/15"
          style={{ "--drift-duration": "11s" } as CSSProperties}
        />
      </div>

      <div className="relative mx-auto grid max-w-6xl gap-4 px-6 pt-14 sm:pt-20 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10 lg:pt-24">
        <div className="lg:pb-24">
          <p className="enter inline-flex items-center gap-2.5 rounded-full bg-white/[0.12] py-1.5 pl-3 pr-4 text-[13px] font-medium text-white/80 sm:text-sm">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full rounded-full bg-white/70 motion-safe:animate-ping" />
              <span className="relative inline-flex size-2 rounded-full bg-white" />
            </span>
            <span className="sr-only">
              카페, 볼링장, 미용실 등 {stats.stores}곳 넘는 매장에서 쓰고
              있어요
            </span>
            <span aria-hidden="true">
              <Typewriter
                words={TYPED_INDUSTRIES}
                className="font-bold text-white"
              />
              에서도 쓰고 있어요
            </span>
          </p>
          {/* h1은 검색해서 들어온 사람이 자기가 친 말을 그대로 봐야 한다.
              확인된 유입 검색어가 "포인트 적립"이라 그 말을 첫 줄에 둔다. */}
          <h1 className="mt-5 text-[2rem] font-bold leading-[1.25] sm:text-5xl sm:leading-[1.2]">
            <span className="enter block" style={delay(0.08)}>
              포인트 적립,
            </span>
            <span className="enter block" style={delay(0.16)}>
              공기계 한 대면
            </span>
            <span className="enter block" style={delay(0.24)}>
              충분합니다
            </span>
          </h1>
          <p
            className="enter mt-6 max-w-md text-[17px] leading-relaxed text-white/85 sm:text-lg"
            style={delay(0.34)}
          >
            결제 금액만 누르면 적립률만큼 자동으로 쌓입니다. 손님은 전화번호만
            누르면 끝. 쓰던 포스는 그대로 두세요.
          </p>
          <div
            className="enter mt-9 flex flex-col gap-3 sm:flex-row"
            style={delay(0.44)}
          >
            <AppStoreButton tone="on-brand" />
            <ContactButton tone="on-brand" />
          </div>
          {/* 숫자는 content/stats.ts 한 곳에서만 온다. 손으로 고치지 말 것.
              data-motion: CountUp이 "아직 안 보이는 중"인지 여기서 확인한다. */}
          <dl
            data-motion
            className="enter mt-12 grid max-w-lg grid-cols-3 gap-4 border-t border-white/20 pt-7"
            style={delay(0.6)}
          >
            <Stat
              value={<CountUp value={stats.stores} suffix="곳+" />}
              label="함께하는 매장"
            />
            <Stat
              value={<CountUp value={stats.customers} suffix="명" />}
              label="누적 가입 고객"
            />
            <Stat
              value={
                <CountUp value={stats.events} format="manCheon" suffix="건" />
              }
              label="쌓인 적립·사용"
            />
          </dl>
        </div>

        {/* 폰은 섹션 바닥에 붙여 잘린 아래쪽이 화면 밖으로 이어지게 둔다.
            떠오를 때 아래로 생기는 틈은 스크린샷 배경과 같은 파랑이라 안 보인다. */}
        <div className="flex items-end justify-center lg:justify-end">
          <div className="enter-rise">
            <Image
              src="/screenshot/phone-stamp.webp"
              alt="포인토 고객 화면 — 이름과 함께 모인 스탬프 6개, 사용 가능한 쿠폰이 보인다"
              width={900}
              height={1487}
              priority
              className="w-[276px] max-w-full sm:w-[330px] lg:w-[380px]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div>
      <dt className="text-2xl font-bold sm:text-[28px]">{value}</dt>
      <dd className="mt-1 text-[13px] leading-snug text-white/70">{label}</dd>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────
   쓰고 있는 매장들 — 업종 이름이 흐르는 띠

   매장 이름은 쓰지 않는다(사장님 동의 없이 실명을 걸지 않는 원칙). 대신
   업종을 보여준다. "카페 앱"이 아니라는 걸 한 줄로 말하는 자리다.
   업종은 2026-12-01 매장 목록에서 손님이 있는 곳만 골랐다.
   ──────────────────────────────────────────────────────────────────────── */

const LIVE_INDUSTRIES = [
  "카페",
  "볼링장",
  "곰탕집",
  "골프",
  "미용실",
  "네일샵",
  "안경원",
  "베이커리",
  "보드게임카페",
  "금은방",
  "뷰티숍",
  "웰니스센터",
];

function StoresBand() {
  return (
    <section className="border-b border-border py-10 sm:py-12">
      <p className="reveal px-6 text-center text-[15px] font-semibold text-app-text-high sm:text-[17px]">
        <span className="text-primary">{stats.stores}곳 넘는 매장</span>이
        포인토로 단골을 쌓고 있어요
      </p>
      {/* 띠는 같은 목록을 두 번 이어 붙여 -50%만큼 흘린다. 두 번째 벌은
          장식이라 화면 읽기 프로그램과 '동작 줄이기' 화면에서는 뺀다. */}
      <div className="marquee mt-6 overflow-hidden">
        <ul className="marquee-track" aria-label="포인토를 쓰는 업종">
          {[...LIVE_INDUSTRIES, ...LIVE_INDUSTRIES].map((label, i) => {
            const copy = i >= LIVE_INDUSTRIES.length;
            return (
              <li
                key={`${label}-${i}`}
                aria-hidden={copy || undefined}
                className={`${copy ? "marquee-copy " : ""}mx-1.5 my-1.5 flex shrink-0 items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-[14px] font-medium text-app-text-high sm:text-[15px]`}
              >
                <span className="size-1.5 rounded-full bg-primary" />
                {label}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────────────
   종이 쿠폰과의 대비 — 이모지 카드 그리드를 대신하는 자리
   ──────────────────────────────────────────────────────────────────────── */

const PAPER = [
  "도장을 찍어 주고, 잃어버렸다고 하면 그만큼 다시 채워 준다",
  "이번 달에 몇 명이 다시 왔는지 알 방법이 없다",
  "다 쓰면 또 인쇄한다. 디자인 바꾸면 또 처음부터",
];

const POINTO = [
  "고객이 번호를 누르면 적립. 잃어버릴 게 없다",
  "오늘 방문·신규·쿠폰 사용이 숫자로 남는다",
  "인쇄물이 없으니 바꾸는 데 비용이 들지 않는다",
];

function PaperVsPointo() {
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <h2 className="reveal max-w-xl text-[26px] font-bold leading-snug sm:text-[34px]">
          종이 쿠폰은, 사장님이 대신 일해 줘야 굴러갑니다
        </h2>
        <div className="mt-10 grid gap-4 sm:mt-12 lg:grid-cols-2 lg:gap-6">
          <div className="reveal rounded-app-xl bg-surface-alt p-7 sm:p-9">
            <p className="text-sm font-semibold text-muted">지금까지</p>
            <ul className="mt-5 space-y-4">
              {PAPER.map((line) => (
                <li key={line} className="flex gap-3 text-muted">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-px w-4 shrink-0 bg-app-line-strong"
                  />
                  <span className="text-[15px] leading-relaxed sm:text-base">
                    {line}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="reveal reveal-late rounded-app-xl border border-primary/15 bg-app-brand-subtle p-7 shadow-app-sm sm:p-9">
            <p className="text-sm font-semibold text-primary">포인토를 쓰면</p>
            <ul className="mt-5 space-y-4">
              {POINTO.map((line) => (
                <li key={line} className="flex gap-3">
                  <Check />
                  <span className="text-[15px] leading-relaxed text-app-text-high sm:text-base">
                    {line}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function Check() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="draw-check mt-1 shrink-0 text-primary"
    >
      <path
        d="M4.5 10.5 8 14l7.5-8"
        pathLength={1}
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ────────────────────────────────────────────────────────────────────────
   제품 투어 — 화면을 좌우로 번갈아 놓아 스크롤에 리듬을 준다
   ──────────────────────────────────────────────────────────────────────── */

function Features() {
  return (
    // 배경색이 스크린샷 배경(#f1f5f9)과 같아야 이미지 테두리가 보이지 않는다.
    <section id="features" className="bg-surface-alt">
      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
        <div className="reveal max-w-xl">
          <p className="text-sm font-semibold text-primary">화면으로 보기</p>
          <h2 className="mt-3 text-[26px] font-bold leading-snug sm:text-[34px]">
            설명서가 필요 없는 화면만 남겼습니다
          </h2>
        </div>

        <div className="mt-14 space-y-20 sm:mt-16 sm:space-y-28">
          <FeatureRow
            index="01"
            title="고객이 하는 일은 번호를 누르는 것뿐"
            body="앱 설치도, 회원가입도, 카드 발급도 없습니다. 매장에 둔 공기계나 태블릿에 전화번호를 넣으면 그 자리에서 적립됩니다."
            bullets={[
              "첫 방문 고객도 같은 화면에서 바로 가입",
              "전화번호 외에는 아무것도 받지 않습니다",
            ]}
            image="phone-keypad"
            alt="전화번호 입력 화면 — 숫자 키패드와 010-1234-5678 입력란"
            width={900}
            height={1523}
          />

          <FeatureRow
            index="02"
            title="결제 금액만 누르면, 적립은 알아서"
            body="적립률을 한 번 정해두면 12,000원의 2%가 240원으로 바로 계산됩니다. 직원이 암산할 일도, 매장마다 다른 규칙을 외울 일도 없습니다."
            bullets={[
              "금액 비례 적립과 직접 입력 중에 고를 수 있어요",
              "스탬프로 운영해도 됩니다. 열 잔에 한 잔도 그대로",
            ]}
            image="phone-points"
            alt="매장 설정 화면과 포인트 적립 화면 — 5,044P가 쌓여 있다"
            width={900}
            height={1484}
            reverse
          />

          <WideShot
            index="03"
            title="오늘 무엇이 오갔는지, 한 화면에"
            body="적립과 사용이 시간 순으로 쌓입니다. 한 건을 누르면 그 고객이 무엇을 썼는지까지 이어서 볼 수 있어요."
            image="tablet-logs"
            alt="태블릿 적립내역 화면 — 날짜별 적립·사용 목록과 오른쪽 상세 패널"
            width={1800}
            height={1064}
          />

          <FeatureRow
            index="04"
            title="포스가 없어도, 사장님이 직접 적립합니다"
            body="번호 뒷자리만 알면 고객을 찾아 바로 적립할 수 있습니다. 손님이 태블릿 앞에 서 있지 않아도 됩니다."
            bullets={[
              "뒷자리 두 자리만으로 검색",
              "적립 실수는 내역에서 되돌리기",
            ]}
            image="phone-search"
            alt="고객 검색 화면 — 번호 뒷자리로 고객을 찾아 적립한다"
            width={900}
            height={1523}
          />

          {/* 같은 "내 매장" 화면이라도 폰 스크린샷은 쓰지 않는다.
              로그인 배지가 카카오로 찍혀 있어서 없는 로그인 수단을 광고하게
              된다. 태블릿 쪽은 Google로 나온다. */}
          <WideShot
            index="05"
            title="매장이 여러 곳이어도 계정은 하나"
            body="구글이나 애플 계정으로 한 번 로그인하면 운영 중인 매장이 모두 보입니다. 매장마다 코드를 외울 필요가 없습니다."
            image="tablet-stores"
            alt="내 매장 화면 — 한 계정에 운영 중인 매장이 목록으로 보인다"
            width={1800}
            height={795}
          />
        </div>
      </div>
    </section>
  );
}

type FeatureRowProps = {
  index: string;
  title: string;
  body: string;
  bullets: string[];
  image: string;
  alt: string;
  width: number;
  height: number;
  reverse?: boolean;
};

function FeatureRow({
  index,
  title,
  body,
  bullets,
  image,
  alt,
  width,
  height,
  reverse = false,
}: FeatureRowProps) {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className={`reveal ${reverse ? "lg:order-2" : ""}`}>
        <p className="tabular text-sm font-semibold text-primary">{index}</p>
        <h3 className="mt-3 text-[22px] font-bold leading-snug sm:text-[28px]">
          {title}
        </h3>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted sm:text-base">
          {body}
        </p>
        <ul className="mt-6 space-y-3">
          {bullets.map((b) => (
            <li key={b} className="flex gap-3">
              <Check />
              <span className="text-[15px] text-app-text-high">{b}</span>
            </li>
          ))}
        </ul>
      </div>
      <div
        className={`reveal reveal-late flex justify-center ${reverse ? "lg:order-1" : ""}`}
      >
        <Image
          src={`/screenshot/${image}.webp`}
          alt={alt}
          width={width}
          height={height}
          sizes="(max-width: 1024px) 320px, 400px"
          className="w-[300px] max-w-full sm:w-[340px] lg:w-[400px]"
        />
      </div>
    </div>
  );
}

function WideShot({
  index,
  title,
  body,
  image,
  alt,
  width,
  height,
}: Omit<FeatureRowProps, "bullets" | "reverse">) {
  return (
    <div>
      <div className="reveal max-w-lg">
        <p className="tabular text-sm font-semibold text-primary">{index}</p>
        <h3 className="mt-3 text-[22px] font-bold leading-snug sm:text-[28px]">
          {title}
        </h3>
        <p className="mt-4 text-[15px] leading-relaxed text-muted sm:text-base">
          {body}
        </p>
      </div>
      <Image
        src={`/screenshot/${image}.webp`}
        alt={alt}
        width={width}
        height={height}
        sizes="(max-width: 1152px) 100vw, 1152px"
        className="reveal reveal-late mt-8 w-full"
      />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────
   업종별 입구

   랜딩은 "카페·볼링장·미용실 어디든"이라고 말하지만, 그건 어느 업종에게도
   자기 이야기로 들리지 않는다. 업종 이름이 박힌 문을 만들어 준다. 검색으로
   업종 페이지에 바로 떨어지는 경로와, 랜딩에서 자기 업종을 찾아 들어가는
   경로가 같은 페이지에서 만난다.
   ──────────────────────────────────────────────────────────────────────── */

function Industries() {
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <div className="reveal max-w-xl">
          <p className="text-sm font-semibold text-primary">업종별로 보기</p>
          <h2 className="mt-3 text-[26px] font-bold leading-snug sm:text-[34px]">
            무엇을 셀지는 매장이 정합니다
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-muted sm:text-base">
            카페는 잔을, 볼링장은 게임을, 학원은 출석을 셉니다. 앱 입장에서는
            전부 같은 숫자입니다.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* 등장(.reveal)과 눌림(.press)은 둘 다 transform을 쓴다. 한 요소에
              두면 transition이 서로 덮으므로 감싸서 나눈다. */}
          {industries.map((industry, i) => (
            <div
              key={industry.slug}
              className={`reveal ${i % 2 ? "reveal-late" : ""}`}
            >
              <Link
                href={`/for/${industry.slug}`}
                className="press group block h-full rounded-app-xl border border-border p-6 transition-colors hover:border-primary/30 hover:bg-app-brand-subtle hover:shadow-app-md"
              >
                <p className="text-[17px] font-bold group-hover:text-primary">
                  {industry.label}
                </p>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">
                  {industry.unit} 단위로 {industry.recommend.mode} 적립
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-[14px] font-medium text-primary">
                  자세히 보기
                  <span
                    aria-hidden="true"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  >
                    →
                  </span>
                </span>
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────────────
   시작하는 법
   ──────────────────────────────────────────────────────────────────────── */

const STEPS = [
  {
    title: "앱을 받고 매장을 등록합니다",
    body: "구글이나 애플 계정으로 로그인한 뒤 매장 정보를 넣으면 됩니다. 사장님 휴대폰 한 대면 시작할 수 있습니다.",
  },
  {
    title: "우리 매장 방식을 고릅니다",
    body: "스탬프 개수, 쿠폰 종류, 환영 문구를 정하세요. 나중에 언제든 바꿀 수 있습니다.",
  },
  {
    title: "손님이 번호를 넣을 화면을 마련합니다",
    body: "쓰던 태블릿이 있으면 손님 쪽으로 돌려 두세요. 없으면 관리자 화면의 QR을 보여드리면 손님 휴대폰에서 번호를 넣습니다.",
  },
];

function HowItWorks() {
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-6">
        <h2 className="reveal max-w-lg text-[26px] font-bold leading-snug sm:text-[34px]">
          오늘 신청하면, 오늘 적립을 시작합니다
        </h2>
        <ol className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
          {STEPS.map((step, i) => (
            <li key={step.title} className="reveal">
              {/* 선이 왼쪽에서 그어지며 단계가 이어지는 느낌을 준다. */}
              <div
                aria-hidden="true"
                className="draw-line mb-6 h-0.5 rounded-full bg-primary"
              />
              <p className="tabular text-sm font-semibold text-primary">
                STEP {i + 1}
              </p>
              <h3 className="mt-2 text-lg font-semibold leading-snug">
                {step.title}
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ────────────────────────────────────────────────────────────────────────
   맺음 CTA
   ──────────────────────────────────────────────────────────────────────── */

function ClosingCta() {
  return (
    <section className="relative overflow-hidden bg-primary text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <LogoSymbol
          spin
          className="absolute -bottom-40 -left-24 w-[360px] text-white/[0.07] sm:w-[440px]"
        />
        <LogoSymbol
          spin
          className="absolute -right-28 -top-36 hidden w-[320px] text-white/[0.05] sm:block"
        />
      </div>
      <div className="reveal relative mx-auto max-w-6xl px-6 py-20 text-center sm:py-24">
        <h2 className="text-[26px] font-bold leading-snug sm:text-[34px]">
          쿠폰 한 번 인쇄할 비용이면,
          <br className="sm:hidden" /> 계속 씁니다
        </h2>
        <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-white/85 sm:text-base">
          어떤 업종인지, 지금 어떻게 적립하고 계신지만 알려주세요. 우리 매장에
          맞는 설정까지 같이 잡아 드립니다.
        </p>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <AppStoreButton tone="on-brand" />
          <ContactButton tone="on-brand" />
        </div>
      </div>
    </section>
  );
}
