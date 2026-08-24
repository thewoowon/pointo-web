import type { Metadata } from "next";
import GiveRequest from "./request";

/**
 * 손님 폰으로 적립 요청 — `/s/{매장코드}/give`.
 *
 * 관리자 화면의 "적립하기" QR이 여기를 가리킨다. 여분의 고객용 기기가 없는 매장에서
 * 손님 폰이 카운터 태블릿의 자리를 대신한다.
 *
 * **손님이 하는 일은 번호 입력까지다.** 적립은 매장 관리자 화면에서 점주가 개수를
 * 넣고 확인해야 일어난다 — 이 페이지는 `sessions/session_{매장코드}` 문서 하나만
 * 건드리고, 스탬프·포인트에는 손대지 않는다. 그래서 웹에 쓰기를 여는 것과 달리
 * "QR만 아는 사람이 집에서 무한 적립"이 성립하지 않는다.
 *
 * 조회 전용 화면(`/s/{매장코드}`)과 주소를 나눈 이유: QR이 서로 다른 용도이고,
 * 조회용은 인쇄물에 붙어 주소가 고정이어야 한다.
 */
export const metadata: Metadata = {
  title: "적립 요청 — 포인토",
  description: "매장에서 안내받은 QR로 적립을 요청하세요.",
  // 손님 개인 흐름이라 검색에 걸릴 이유가 없다.
  robots: { index: false, follow: false },
};

export default async function CustomerGivePage({
  params,
}: {
  params: Promise<{ storeCode: string }>;
}) {
  const { storeCode } = await params;
  return <GiveRequest storeCode={storeCode.toUpperCase()} />;
}
