import type { Metadata } from "next";
import { LegalShell } from "@/components/site/site-chrome";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: `개인정보처리방침 — ${SITE.name}`,
};

export default function PrivacyPage() {
  return (
    <LegalShell title="개인정보처리방침">
      <p>
        {SITE.legalName}(이하 “회사”)는 「개인정보 보호법」 등 관련 법령에 따라 WeCal 서비스 이용자의
        개인정보를 보호하고, 이와 관련한 고충을 신속하게 처리하기 위하여 다음과 같이 처리방침을
        둡니다.
      </p>

      <section>
        <h2 className="text-lg font-bold">1. 수집하는 개인정보</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>회원가입: 이름, 생년월일, 이메일, 비밀번호(암호화 저장), 휴대폰 번호, 이메일 인증 기록</li>
          <li>서비스 이용: 캘린더·일정·투표·회비·계좌(은행명·계좌번호·예금주), 권한, 알림 수신 정보</li>
          <li>결제: 결제 고객키, 카드 표시명(브랜드·끝자리). 카드번호 원문은 회사가 저장하지 않으며 {SITE.paymentProvider}가 처리합니다.</li>
          <li>고객지원: 문의자 이름, 이메일, 연락처, 문의 내용</li>
          <li>자동 수집: 접속 기록, 쿠키·세션, 푸시 구독 정보(브라우저 엔드포인트)</li>
          <li>선택: 카카오 계정 식별자·닉네임(카카오 인증을 켠 경우)</li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">2. 이용 목적</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>회원 식별, 로그인, 이메일 인증, 아이디·비밀번호 찾기, 캘린더 멤버십 운영</li>
          <li>일정·투표·회비·엔빵·콕콕·사전 알림 제공</li>
          <li>이용권 결제·정기 청구·환불·고객 응대</li>
          <li>서비스 장애 대응, 중복 가입·무료 체험 남용 방지, 약관 변경 안내</li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">3. 보유 기간</h2>
        <p className="mt-2">
          회원 탈퇴 시 지체 없이 파기합니다. 다만 전자상거래법 등 법령에 따라 계약·청약철회 기록은
          5년, 대금결제 및 재화 공급 기록은 5년, 소비자 불만·분쟁 처리 기록은 3년, 접속 기록은
          통신비밀보호법에 따라 3개월 보관할 수 있습니다.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">4. 제3자 제공과 처리 위탁</h2>
        <p className="mt-2">
          회사는 이용자의 동의 없이 개인정보를 제3자에게 제공하지 않습니다. 서비스 제공을 위해 아래
          업무를 위탁합니다.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>결제 대행: {SITE.paymentProvider} (카드 등록, 빌링키 발급, 정기 결제)</li>
          <li>클라우드 호스팅·데이터베이스: 서비스 인프라 운영</li>
          <li>선택) 카카오: 카카오 로그인 및 초대 메시지 발송</li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">5. 이용자의 권리</h2>
        <p className="mt-2">
          이용자는 언제든지 자신의 개인정보 열람·정정·삭제·처리정지를 요청할 수 있습니다. 고객지원
          페이지 또는 {SITE.email || "서비스 내 문의"}로 요청하면 지체 없이 처리합니다. 법정대리인은
          만 14세 미만 아동의 개인정보에 대해 같은 권리를 행사할 수 있습니다. 본 서비스는 만 14세
          미만의 가입을 예정하지 않습니다.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">6. 파기 절차</h2>
        <p className="mt-2">
          목적 달성 후 별도 보관이 필요한 정보는 법령이 정한 기간 동안 분리 보관한 뒤 복구되지 않는
          방법으로 삭제합니다. 전자 파일은 복구 불가능한 기술적 방법으로, 출력물은 분쇄 또는
          소각합니다.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">7. 안전성 확보 조치</h2>
        <p className="mt-2">
          비밀번호는 일방향 암호화하고, 전송 구간은 HTTPS를 사용합니다. 결제 카드 원문은 저장하지
          않습니다. 접근 권한을 최소화하고 접속 기록을 남깁니다.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">8. 개인정보 보호책임자</h2>
        <p className="mt-2">
          개인정보 관련 문의는 고객지원 또는 아래 연락처로 접수합니다.
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>상호: {SITE.legalName}</li>
          {SITE.representative ? <li>보호책임자: {SITE.representative}</li> : null}
          {SITE.email ? <li>전자우편: {SITE.email}</li> : null}
          {SITE.phone ? <li>전화: {SITE.phone}</li> : null}
          {SITE.address ? <li>주소: {SITE.address}</li> : null}
        </ul>
        <p className="mt-2 text-zinc-500">
          운영 정보가 비어 있으면 환경 변수로 대표자·연락처를 넣은 뒤 이 페이지에 표시됩니다.
        </p>
      </section>

      <p className="text-zinc-500">공고일: 2026년 10월 13일 / 시행일: 2026년 10월 13일</p>
    </LegalShell>
  );
}
