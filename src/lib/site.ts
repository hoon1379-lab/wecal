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
    "캘린더별 월 구독 이용권(소모임 콕콕권 2,900원, 방장 콕콕권 4,900원, 회장 콕콕권 9,900원). 첫결제 이벤트로 계정당 첫 결제에 1,900원을 할인합니다(소모임 1,000원, 방장 3,000원, 회장 8,000원). 다음 달부터는 기존 월 요금입니다. 각 이용권은 고른 그 캘린더에만 적용됩니다. 카드를 등록하면 계정당 1회, 기능을 해제할 캘린더 1개에 10일 무료 체험이 시작되고 11일차에 진행 여부를 결정합니다. 이미 체험한 계정이나 같은 카드는 바로 결제됩니다. 자동 결제되지 않으며, 반응이 없으면 권한이 회수됩니다. 13명을 넘는 모임은 결제하지 않으면 보기만 할 수 있습니다. 결제 후 해당 월은 환불이 불가능하고, 해지하면 이달 만료일까지는 그대로 쓸 수 있습니다. 13명까지는 무료이며 일반 멤버는 결제하지 않습니다.",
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
