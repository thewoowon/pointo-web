/**
 * 사이트 상수 — 도메인, 서비스 이름, 회사 정보.
 *
 * 이 값들이 흩어져 있으면 sitemap은 https, canonical은 http, JSON-LD는 www가
 * 붙는 식으로 조용히 갈라진다. 검색엔진은 그걸 서로 다른 사이트로 본다.
 */

export const SITE_URL = "https://hellopointo.com";

export const SITE_NAME = "포인토";

export const SITE_TAGLINE = "매장 포인트 적립, 공기계 한 대로";

export const SITE_DESCRIPTION =
  "매장 포인트 적립을 공기계 한 대로 시작하세요. 결제 금액만 누르면 적립률만큼 자동으로 쌓입니다. 손님은 전화번호만 입력하고 앱 설치도 회원가입도 없습니다. 카페·볼링장·미용실 어디든, 쓰던 포스는 그대로 두세요.";

export const APP_STORE_URL = "https://apps.apple.com/app/id6763893004";

export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.thewoowon.pointo";

export const CONTACT_EMAIL = "thewoowon@gmail.com";

/** 절대 URL로 바꾼다. JSON-LD와 canonical은 상대 경로를 받지 않는다. */
export const absoluteUrl = (path: string) =>
  new URL(path, SITE_URL).toString();
