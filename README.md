# WeCal

계모임·동호회·소모임·업무·개인 일정을 목적별 캘린더로 운영하는 공유 캘린더 MVP입니다. 한국 표준(일요일 시작, 공휴일·음력), 여러 날짜·여러 캘린더 한 번에 등록, 정원/대기자, 회비와 콕 찌르기를 한 화면에서 처리합니다.

## 실행

```bash
npm install
cp .env.example .env.local
npm run dev
```

브라우저에서 [http://127.0.0.1:43123](http://127.0.0.1:43123) 을 엽니다.

시연 데이터는 2026년 10월(한글날·계모임 곗날·정기런)을 기준으로 들어 있습니다. Supabase 환경 변수가 있으면 모든 변경을 Postgres에 저장하며, 환경 변수가 없을 때는 로컬 메모리 데이터로 실행됩니다.

`npm run dev`를 중복 실행해도 포트 충돌 오류를 내지 않습니다. WeCal이 이미
43123 포트에서 실행 중이면 현재 주소를 안내하고 종료합니다. 다른 프로그램이
43123 포트를 사용 중이면 43124부터 빈 포트를 찾아 실행합니다. 직접 포트를
지정하려면 다음처럼 실행할 수 있습니다.

```bash
PORT=44000 npm run dev
```

## Supabase

연결에 필요한 값은 다음 두 개입니다.

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

DB 스키마와 seed는 `supabase/migrations/`에 있습니다. `workspaces`, `members`, `calendars`, `calendar_members`, `events`, `poll_responses`, `dues_records`, `notifications`, `workspace_settings`를 사용하며 모든 공개 테이블에 RLS가 적용됩니다.

현재 MVP는 인증 없는 데모 워크스페이스 정책입니다. 실제 사용자 출시 전에는 Supabase Auth와 캘린더 멤버십 기반 정책으로 교체해야 합니다.

## MVP에 들어 있는 것

- 캘린더 타입 5종(개인 포함) + ⭐ 전체 요약(조회 전용) + 충돌 경고·레이어 필터
- 일요일 시작 월간/주간, 공휴일 빨간 배지, 음력·초하루/보름·24절기, 음력 반복
- 양력 반복: 매주(요일 선택), 매월(일자 선택), 매년(같은 월·일)
- FR-303 다중 날짜 일괄 등록, FR-304 다중 캘린더 체크 등록 (`POST /api/v1/events/bulk`)
- 동호회 정원·대기·게스트, 소모임 4인 캡 + 동호회 전환, 업무 태그·바쁨, iCal 읽기 오버레이
- 계모임 Phase 1: SMS 파싱, 카뱅/토스 CSV 매칭, 토스·카카오페이 송금 링크, 콕 찌르기
- 데스크톱 대시보드 + 모바일 시트 탭 + 홈 위젯 미리보기 3종
- 현황 메뉴: 연간 총괄 참석율·투표율, 캘린더별 참석율·투표율과 투표왕·참석왕(미응답은 참석 모수에서 제외), 회비 사용 이력
- WeCal 이름 앞의 파란 캘린더 대표 아이콘
- 일정이 있는 날과 주간 보기에서도 날짜 칸이나 `+`로 일정을 추가
- 재투표 취소, 방장·부관리자만 일정 삭제 (`DELETE /api/v1/events/{id}`)
- 업무·개인 캘린더와 멤버 13명 이하 일반 캘린더는 멤버도 일정 등록·수정
- 다른 멤버의 일정 변경을 바로 반영하고, 같은 일정 동시 저장은 최신본을 살림

전체 요구사항과 수용 기준은 [`PRD.md`](./PRD.md)를 참고하세요.

## 넣지 않은 것 (Phase 2)

금융결제원 오픈뱅킹 실시간 동기화, `bulk_group_id` / `cross_post_group_id`로 일괄 수정·삭제 UI.

공휴일·음력은 한국천문연구원 특일 API 대신 2025–2027 특일 테이블과 `korean-lunar-calendar`(KARI 기준)를 사용합니다.
