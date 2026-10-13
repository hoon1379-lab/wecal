export const APP_PATH = "/app";

export function appCalendarPath(calendarId?: string | null) {
  if (!calendarId) return APP_PATH;
  return `${APP_PATH}?calendar=${encodeURIComponent(calendarId)}`;
}

function env(name: string) {
  return process.env[name]?.trim() ?? "";
}

/** 토스페이먼츠 라이브 심사·푸터에 쓰는 운영 정보. 값은 환경 변수로 채웁니다. */
export const SITE = {
  name: "WeCal",
  tagline: "모임·그룹 특화 공유 캘린더",
  description:
    "계모임·동호회·소모임·업무·개인·커플 일정을 한국 표준 캘린더에서 같이 보고, 참석 투표·회비·엔빵·콕콕 알림을 한 서비스에서 처리합니다.",
  legalName: env("WECAL_LEGAL_NAME") || "WeCal",
  representative: env("WECAL_REPRESENTATIVE"),
  businessNumber: env("WECAL_BUSINESS_NUMBER"),
  mailOrderNumber: env("WECAL_MAIL_ORDER_NUMBER"),
  address: env("WECAL_ADDRESS"),
  phone: env("WECAL_PHONE"),
  email: env("WECAL_SUPPORT_EMAIL"),
  paymentProvider: "토스페이먼츠",
  product:
    "캘린더별 월 구독 이용권(소모임 콕콕권 2,900원, 방장 콕콕권 4,900원, 회장 콕콕권 9,900원). 카드를 등록하면 10일 무료 체험 후 11일차에 결제되며, 결제 후 해당 월은 환불이 불가능합니다. 13명까지는 무료이며 일반 멤버는 결제하지 않습니다.",
};

export function operatorLines() {
  return [
    ["상호", SITE.legalName],
    ["대표자", SITE.representative],
    ["사업자등록번호", SITE.businessNumber],
    ["통신판매업 신고", SITE.mailOrderNumber],
    ["사업장 주소", SITE.address],
    ["대표 전화", SITE.phone],
    ["전자우편", SITE.email],
    ["결제 대행", SITE.paymentProvider],
  ].filter(([, value]) => Boolean(value));
}
