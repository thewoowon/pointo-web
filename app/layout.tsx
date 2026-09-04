import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

/**
 * 루트 레이아웃 — html/body, 폰트, 전역 스타일만 담당한다.
 *
 * 헤더/푸터 같은 마케팅 크롬은 `(marketing)/layout.tsx`로 내렸다.
 * 점주 대시보드인 `(app)`은 그 크롬을 쓰지 않기 때문이다.
 */

/*
 * Pretendard — RN 앱과 같은 서체. 시스템 한글 폴백(Apple SD Gothic Neo 등)은
 * 기기마다 자간과 굵기가 달라서, 앱은 Pretendard인데 웹만 딴 얼굴이 됐다.
 *
 * 원본 Variable은 2MB라 랜딩에 그냥 얹을 수 없어 KS X 1001 한글 2,350자 +
 * 라틴·문장부호로 서브셋했다(456KB). 한 파일로 45~920 굵기를 모두 커버한다.
 * 서브셋 밖의 희귀 음절(사람·매장 이름에 드물게 나온다)은 폴백으로 떨어진다.
 * 만드는 법은 docs/fonts.md 참고.
 */
const pretendard = localFont({
  src: "./fonts/PretendardVariable.subset.woff2",
  weight: "45 920",
  style: "normal",
  display: "swap",
  variable: "--font-pretendard",
  fallback: [
    "-apple-system",
    "BlinkMacSystemFont",
    "Apple SD Gothic Neo",
    "Malgun Gothic",
    "system-ui",
    "sans-serif",
  ],
});

const SITE_URL = "https://hellopointo.com";

/*
 * 제목과 키워드는 사장님이 실제로 친 말에서 나왔다.
 *
 * 회수된 설문에서 유입 경로가 "네이버에 '포인트 적립'이라고 검색했다"였다.
 * 광고 없이 확인된 유일한 채널이다. 아무도 "포스 안 바꾸는 로열티"라고
 * 검색하지 않으므로, 그건 헤드라인이 아니라 뒤에서 받쳐주는 말로 내린다.
 *
 * '태블릿'을 앞세우지 않는 것도 같은 이유다. 응답한 사장님은 핸드폰 공기계
 * 한 대로 쓰고 있었는데, 태블릿이 준비물처럼 읽히면 없는 사람은 돌아선다.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "포인토 — 매장 포인트 적립, 공기계 한 대로",
    template: "%s · 포인토",
  },
  description:
    "매장 포인트 적립을 공기계 한 대로 시작하세요. 결제 금액만 누르면 적립률만큼 자동으로 쌓입니다. 손님은 전화번호만 입력하고 앱 설치도 회원가입도 없습니다. 카페·볼링장·미용실 어디든, 쓰던 포스는 그대로 두세요.",
  keywords: [
    "포인토",
    "포인트 적립",
    "매장 포인트 적립",
    "가게 포인트 적립",
    "포인트 적립 앱",
    "적립률",
    "스탬프 앱",
    "적립 앱",
    "종이 쿠폰 대체",
    "매장 단골 관리",
    "포스 없이 적립",
  ],
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: SITE_URL,
    siteName: "포인토",
    title: "포인토 — 매장 포인트 적립, 공기계 한 대로",
    description:
      "결제 금액만 누르면 적립률만큼 자동 적립. 손님은 전화번호만 입력하면 됩니다. 가장 간단한 매장 적립 서비스.",
  },
  twitter: {
    card: "summary_large_image",
    title: "포인토 — 매장 포인트 적립, 공기계 한 대로",
    description:
      "결제 금액만 누르면 적립률만큼 자동 적립. 손님은 전화번호만 입력하면 됩니다.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      className={`${pretendard.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
