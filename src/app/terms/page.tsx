import type { Metadata } from "next";
import { LegalShell } from "@/components/site/site-chrome";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: `이용약관 — ${SITE.name}`,
};

export default function TermsPage() {
  return (
    <LegalShell title="이용약관">
      <p>
        이 약관은 {SITE.legalName}(이하 “회사”)가 제공하는 공유 캘린더 서비스 WeCal(이하 “서비스”)의
        이용 조건과 회사·이용자의 권리·의무를 정합니다. 서비스를 이용하면 이 약관에 동의한 것으로
        봅니다.
      </p>

      <section>
        <h2 className="text-lg font-bold">제1조 (목적)</h2>
        <p className="mt-2">
          회사는 계모임·동호회·소모임·업무·개인·커플 일정을 함께 보고, 참석 투표·회비·엔빵·알림을
          처리하는 온라인 서비스를 제공합니다.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">제2조 (정의)</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>“이용자”는 이 약관에 따라 서비스를 쓰는 회원과 비회원을 말합니다.</li>
          <li>“회원”은 이메일 계정으로 가입하고 로그인한 사람을 말합니다.</li>
          <li>
            “캘린더”는 회원이 만들거나 초대받아 쓰는 일정 공간을 말하며, 종류에 따라 개인·커플·동호회·
            계모임·소모임·업무·iCal이 있습니다.
          </li>
          <li>
            “이용권”은 특정 캘린더에 대해 회사가 유료로 제공하는 월 구독 상품(소모임 콕콕권, 방장
            콕콕권, 회장 콕콕권)을 말합니다.
          </li>
        </ol>
      </section>

      <section>
        <h2 className="text-lg font-bold">제3조 (약관의 게시와 개정)</h2>
        <p className="mt-2">
          회사는 이 약관을 서비스 초기 화면과 홈페이지 하단에 게시합니다. 관련 법령을 위반하지 않는
          범위에서 약관을 개정할 수 있으며, 개정 시 적용 일자와 사유를 최소 7일 전에 공지합니다.
          이용자에게 불리한 변경은 최소 30일 전에 공지합니다.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">제4조 (서비스의 내용)</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>한국 표준(일요일 시작, 공휴일·음력) 공유 캘린더와 일정 등록·수정·삭제</li>
          <li>참석 투표, 정원·대기, 회비 현황, 엔빵 계산, 멤버 초대, 앱 푸시 알림</li>
          <li>
            유료 이용권 기능: 미투표·미납 콕콕, 통장 CSV·입금 알림 매칭, 연간 현황·투표왕·참석왕,
            14명 이상 초대(방장 콕콕권), 100명 이상 운영(회장 콕콕권)
          </li>
        </ol>
      </section>

      <section>
        <h2 className="text-lg font-bold">제5조 (회원가입)</h2>
        <p className="mt-2">
          가입은 이름, 생년월일, 이메일 아이디, 비밀번호, 휴대폰 번호로 하며, 이메일로 받은 인증번호를
          확인한 뒤에 완료됩니다. 이름·생년월일·전화번호 중 두 가지 이상이 기존 회원과 같으면 가입되지
          않으며 “기존아이디가 있습니다.”로 안내합니다. 아이디 찾기는 이름·생년월일·전화번호가 일치하면
          가입 이메일로 아이디를 보냅니다. 비밀번호 찾기는 같은 이메일 인증번호로 재설정합니다. 타인의
          정보를 도용하거나 허위 정보를 적으면 서비스 이용이 제한될 수 있습니다.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">제6조 (유료 이용권과 결제)</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            판매 상품: {SITE.product} 개인·커플·iCal 캘린더는 이용권 대상이 아닙니다.
          </li>
          <li>
            결제는 {SITE.paymentProvider} 자동결제(빌링)로 이루어집니다. 이용권을 켜면 카드를 먼저
            등록하고 10일 무료 체험을 시작합니다. 무료 체험은 계정당 1회이며, 이미 체험한 계정이나
            같은 카드로는 추가 체험이 제공되지 않고 바로 결제됩니다. 체험 9일차와 10일차에 사전 알림을
            보내고, 11일차에는 자동 결제 대신 진행 여부를 결정합니다. 반응이 없으면 권한이 회수됩니다.
            13명을 넘는 모임은 결제하지 않으면 방장·부관리자·멤버 모두 보기만 할 수 있습니다. 결제가
            이루어진 뒤에는 매월 같은 카드로 자동 청구합니다. 해지하면 이달 만료일까지는 서비스를
            이용할 수 있고, 다음 결제 일 이후에는 권한이 회수됩니다.
          </li>
          <li>일반 멤버는 결제하지 않습니다. 해당 캘린더의 운영진만 이용권을 구매합니다.</li>
          <li>13명까지는 기본 기능(일정·투표·회비 보기)을 무료로 이용할 수 있습니다.</li>
          <li>
            결제 취소·환불은 전자상거래법과 {SITE.paymentProvider} 정책, 제7조를 따릅니다. 이미 제공된
            해당 월 디지털 서비스에 대해서는 법령이 허용하는 범위에서 청약철회가 제한될 수 있습니다.
          </li>
        </ol>
      </section>

      <section>
        <h2 className="text-lg font-bold">제7조 (청약철회와 환불)</h2>
        <p className="mt-2">
          이용권은 디지털 콘텐츠입니다. 10일 무료 체험 기간에는 요금이 청구되지 않습니다. 운영진이
          11일차에 결제를 진행한 뒤에는 해당 월 이용권은 환불이 불가능합니다. 해지해도 이달 만료일까지는
          이용할 수 있습니다. 회사의 귀책으로 서비스를 제공하지 못한 경우에는 이용하지 못한 기간에
          해당하는 금액을 환불합니다.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">제8조 (이용자의 의무)</h2>
        <p className="mt-2">
          이용자는 법령과 이 약관, 캘린더 멤버 간의 신뢰를 해치는 행위(무단 수집, 스팸 알림, 타인
          사칭, 서비스 장애 유발)를 해서는 안 됩니다. 캘린더에 올린 일정·회비·계좌 정보의 정확성은
          해당 운영진과 작성자의 책임입니다.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">제9조 (서비스의 중단)</h2>
        <p className="mt-2">
          설비 점검, 기간통신사업자의 중단, 천재지변 등 상당한 이유가 있으면 서비스 제공을 일시
          중단할 수 있습니다. 사전 공지가 어려운 경우에는 사후에 알립니다.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">제10조 (책임의 제한)</h2>
        <p className="mt-2">
          회사는 이용자가 캘린더에 게시한 정보, 멤버 간 금전 정산, 회비 미납, 엔빵 입금 여부 등
          이용자 사이의 분쟁에 대해 개입하거나 배상하지 않습니다. 무료로 제공되는 기능의 장애에
          대해서도 고의 또는 중대한 과실이 없는 한 책임을 지지 않습니다.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">제11조 (준거법과 관할)</h2>
        <p className="mt-2">
          이 약관은 대한민국 법을 따릅니다. 서비스와 관련한 분쟁은 민사소송법상의 관할 법원에
          제기합니다.
        </p>
      </section>

      <p className="text-zinc-500">공고일: 2026년 10월 13일 / 시행일: 2026년 10월 13일</p>
    </LegalShell>
  );
}
