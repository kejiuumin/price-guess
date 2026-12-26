# 설계 문서

[README로 돌아가기](../README.md) · [요구사항 명세와 기능점수](requirements.md) · [시험 문서](testing.md)

FR 번호는 [요구사항 명세](requirements.md)의 기능 번호입니다.

| 관점 | 다이어그램 |
|---|---|
| 기능 | [1. 유스케이스](#1-유스케이스-다이어그램), [2. 유스케이스 명세](#2-유스케이스-명세), [3. 자료 흐름도](#3-자료-흐름도dfd) |
| 구조 | [4. 구성](#4-구성-무엇이-어디에서-도나), [5. 모듈](#5-모듈-코드끼리의-관계), [6. 자료](#6-자료-무엇을-저장하나) |
| 동작 | [7. 순서](#7-순서-붙여-넣으면-채점되기까지), [8. 채점 활동](#8-활동-가격-하나를-채점하는-규칙), [9. 갱신 활동](#9-활동-매주-자료를-갱신하는-과정), [10. 상태](#10-상태-게임-한-판) |
| 화면 | [11. 화면 흐름](#11-화면-흐름) |

## 1. 유스케이스 다이어그램

사람 모양은 **액터**(사이트를 쓰거나 사이트와 주고받는 쪽), 타원은 **유스케이스**(하는 일)입니다. GitHub Actions와 GenRank.com은 사람이 아니지만 바깥에서 주고받으므로 액터로 그립니다.

![유스케이스 다이어그램. 사려는 사람은 채점, 제품 확인, 게임, 발견을 쓰고 GitHub Actions와 GenRank.com은 새 측정 받기에 참여한다](usecase.svg)

- **«include»:** 그 일을 할 때 반드시 함께 하는 일입니다.
- **«extend»:** 원할 때만 더 하는 일입니다.

## 2. 유스케이스 명세

### UC-1. AI 답 채점하기

| 항목 | 내용 |
|---|---|
| 액터 | 사려는 사람 |
| 사전 조건 | AI에게 받은 답을 복사해 둠 |
| 기본 흐름 | 1. 첫 화면의 칸에 답을 붙여 넣는다<br>2. 답에서 가격과 제품을 찾는다<br>3. 공식몰 가격과 견준다<br>4. 가격마다 맞음, 공식몰과 다름, 확인 못 함을 표시한다 |
| 확장 | 다른 가격을 짚은 질문을 복사해 AI에게 다시 묻는다(FR-03) |
| 예외 | 글이 10자보다 짧음: 답을 통째로 넣어 달라고 안내<br>가격이 없음: 원 단위 가격이 없다고 알림<br>모르는 제품뿐임: 모른다고 알리고 물을 질문을 줌<br>자료를 못 받음: 다시 눌러 달라고 안내하고 글은 그대로 둠 |
| 사후 조건 | 붙여 넣은 글은 저장하지도 보내지도 않음 |

### UC-2. 제품 가격 확인하기

| 항목 | 내용 |
|---|---|
| 액터 | 사려는 사람 |
| 사전 조건 | 없음 |
| 기본 흐름 | 1. 제품을 이름으로 찾거나 카테고리에서 고른다<br>2. 공식몰 가격과 AI별 가격을 본다<br>3. 공식몰 열기로 지금 가격을 확인한다 |
| 확장 | 가게에서 본 가격을 넣어 견준다(FR-06)<br>제품을 담아 두고 다음에 변화를 본다(FR-07, 08) |
| 예외 | 없는 제품: AI에게 물을 질문을 안내<br>저장이 막힌 브라우저: 저장할 수 없다고 알림 |
| 사후 조건 | 담은 제품은 이 기기에만 저장됨 |

### UC-3. AI와 가격 맞히기

| 항목 | 내용 |
|---|---|
| 액터 | 사려는 사람 |
| 사전 조건 | 없음 |
| 기본 흐름 | 1. 전체, 카테고리, 오늘의 5문제 중 하나를 고른다<br>2. 제품의 공식몰 가격을 정한다<br>3. 정답과 AI 가격이 나오고 더 가까운 쪽이 이긴다<br>4. 5문제를 마치면 결과를 보여 준다 |
| 확장 | 결과를 복사한다(FR-12) |
| 예외 | 자료가 3초 넘게 안 옴: 느리다고 알리고 기다림<br>자료를 못 받음: 다시 불러오기와 제품별 가격으로 가는 길을 줌 |
| 사후 조건 | 기록이 이 기기에 저장됨. 오늘의 5문제는 하루 첫 결과만 남음 |

### UC-4. 새 측정 받기

| 항목 | 내용 |
|---|---|
| 액터 | GitHub Actions, GenRank.com |
| 사전 조건 | API 키가 저장소의 비밀 값에 있음 |
| 기본 흐름 | 1. 매주 월·화요일에 시작한다<br>2. 테스트한다<br>3. 답변을 받아 이상한 값을 버리고 가격을 읽는다<br>4. 새 자료로 다시 테스트하고 배포한다 |
| 예외 | API 오류: 두 번 더 해 보고, 안 되면 지난 자료를 지킴<br>테스트 실패: 배포하지 않고 지금 사이트를 지킴 |
| 사후 조건 | 새 자료가 저장되고 사이트가 바뀜 |

## 3. 자료 흐름도(DFD)

### 0단계: 전체

```mermaid
flowchart LR
  U["사려는 사람"] -- "AI 답, 가게 가격, 맞힌 가격" --> S(("AI보다<br>잘 맞혀?"))
  S -- "채점 결과, 물을 질문, 승패" --> U
  G["GenRank.com"] -- "AI 답변 원문, 분야 이름" --> S
  M["제조사 공식몰"] -- "직접 확인한 판매가" --> S
```

### 1단계: 안에서 하는 일

원은 처리, 원통은 저장소입니다.

```mermaid
flowchart TB
  G["GenRank.com"] -- 답변 원문 --> P1(("1. 받아서<br>검사하기"))
  P1 -- 깨끗한 답변 --> P2(("2. 가격<br>읽기"))
  P2 -- 제품별 AI 가격 --> D1[("AI 가격 기록")]
  M["제조사 공식몰"] -- 판매가 --> D2[("공식몰 가격표")]
  U["사려는 사람"] -- 붙여 넣은 답 --> P3(("3. 채점<br>하기"))
  D2 --> P3
  P3 -- "채점 결과, 질문" --> U
  D1 --> P4(("4. 견주고<br>통계 내기"))
  D2 --> P4
  P4 -- "제품별 차이, 찾은 사실" --> U
  U -- 맞힌 가격 --> P5(("5. 게임"))
  D1 --> P5
  D2 --> P5
  P5 -- 승패 --> U
  P5 <-- 기록과 출석 --> D3[("이 기기의 기록")]
```

'3. 채점하기'도 '2. 가격 읽기'와 같은 규칙([`read.js`](../src/read.js))을 씁니다.

## 4. 구성: 무엇이 어디에서 도나

브라우저는 GenRank.com API를 부르지 않습니다. API 키는 GitHub Actions 안에만 있습니다.

```mermaid
flowchart TB
  API[("GenRank.com API")]
  M["제조사 공식몰<br>사람이 직접 확인"]
  subgraph CI["GitHub Actions"]
    F["fetch-genrank.mjs<br>답변 받기"] --> V["validate.mjs<br>이상한 값 버리기"] --> R1["read.js<br>가격 읽기"]
    R1 --> DATA[("data/")]
    DATA --> BD["build.mjs<br>페이지 만들기"]
  end
  subgraph WEB["GitHub Pages"]
    P["정적 페이지 91쪽"]
  end
  subgraph BR["사용자의 브라우저"]
    MK["mark.js, grade.js<br>채점"] --> R2["read.js<br>같은 규칙"]
    GM["game.js<br>게임"]
    LS[("localStorage<br>기록, 담아 둔 제품")]
    GM <--> LS
  end
  API --> F
  M --> DATA
  BD --> P
  P --> MK
  P --> GM
```

## 5. 모듈: 코드끼리의 관계

클래스 없이 함수로 만들어서, 클래스 다이어그램 형식으로 파일과 주요 함수를 나타냈습니다. 화살표는 "가져다 쓴다"는 뜻입니다.

```mermaid
classDiagram
  direction LR
  class mark["mark.js"] {
    첫 화면 채점
  }
  class page["page.js"] {
    제품 찾기, 담기, 비교
  }
  class game["game.js"] {
    게임 화면
  }
  class grade["grade.js"] {
    +grade(answer, products)
    +askAgain(g, checkedAt)
    +headline(g)
    +sheetHtml(g, options)
    +pickAnswers(results, products)
  }
  class read["read.js"] {
    +parsePrice(raw)
    +locate(answer, product, all)
    +findPrice(answer, product, all)
    +priceDate(answer)
  }
  class rules["game-rules.js"] {
    +judge(mine, ai, answer)
    +pickDeck(pool, exact, done, n)
    +dailyDeck(products, exact, day, n)
  }
  class format["format.js"] {
    +officialGap(v, p)
    +checkSeen(seen, official, ai)
    +saysOfficial(quote)
    +esc(text)
  }
  class watch["watch.js"] {
    +saveWatch(w)
    +watchText(before, now, short)
  }
  class store["store.js"] {
    +write(key, value)
    +readRecord()
    +readDaily()
    +readWatch()
  }
  mark --> grade
  mark --> format
  grade --> read
  grade --> format
  page --> format
  page --> watch
  game --> rules
  game --> format
  game --> watch
  game --> store
  watch --> store
```

자료를 받는 [`fetch-genrank.mjs`](../scripts/fetch-genrank.mjs)와 페이지를 만드는 [`build.mjs`](../scripts/build.mjs)도 `read.js`나 `grade.js`를 거쳐 같은 규칙을 씁니다. 그림과 효과음 파일(`art.js`, `sound.js`)은 뺐습니다.

## 6. 자료: 무엇을 저장하나

```mermaid
erDiagram
  PRODUCT["제품 (직접 확인)"] {
    string id PK
    string name "제품 이름"
    int price "공식몰 가격"
    int max "정가나 가장 높은 값"
    string mall "제조사"
    string url "공식몰 주소"
    date checked "확인한 날"
  }
  SAID["AI가 말한 가격 (GenRank.com)"] {
    string product_id FK
    string ai "AI 이름"
    int price "말한 가격"
    string quote "답변 원문"
    string slug "GenRank.com 질문"
    date week "측정한 주"
  }
  WATCH["담아 둔 제품 (이 기기)"] {
    string product_id FK
    int price "담을 때 AI 가격"
  }
  DAILY["오늘의 5문제 기록 (이 기기)"] {
    date date "마지막으로 한 날"
    string line "승패"
    int streak "연속 일수"
  }
  PRODUCT ||--o{ SAID : "AI가 가격을 말함"
  PRODUCT ||--o| WATCH : "담음"
```

읽기 쉽게 주요 항목만 적었습니다. 실제 파일은 [`data/`](../data)에 있고, 이 기기의 기록은 [`src/store.js`](../src/store.js)가 읽고 씁니다.

## 7. 순서: 붙여 넣으면 채점되기까지

```mermaid
sequenceDiagram
  actor U as 사용자
  participant M as mark.js
  participant W as GitHub Pages
  participant G as grade.js
  participant R as read.js
  U->>M: 붙여 넣을 칸을 누름
  M->>W: 공식몰 가격표 요청
  W-->>M: products.json
  U->>M: AI 답 붙여 넣기
  Note over U,R: 붙여 넣은 글은 브라우저 밖으로 나가지 않음
  M->>G: 답 채점
  loop 제품 84개마다
    G->>R: 이 제품의 가격이 있나
    R-->>G: 가격과 줄 번호, 없거나 헷갈리면 없음
  end
  G-->>M: 맞음, 공식몰과 다름, 확인 못 함
  M-->>U: 채점한 답과 공식몰 링크
  U->>M: AI에게 다시 묻기
  M-->>U: 질문을 복사함
```

## 8. 활동: 가격 하나를 채점하는 규칙

```mermaid
flowchart TD
  A(["답에서 가격을 찾음"]) --> B{"아는 제품의<br>가격인가"}
  B -- "아니요, 헷갈림" --> U["확인 못 함"]
  B -- 예 --> C{"할인가, 차이,<br>다른 가게 값인가"}
  C -- 예 --> U
  C -- 아니요 --> D{"공식몰 가격 폭과<br>겹치는가"}
  D -- "예, 오차 1% 이내 포함" --> O["맞음"]
  D -- 아니요 --> X["공식몰과 다름<br>공식몰 가격을 적음"]
```

"31만 원대"처럼 어림한 값은 31만~32만 원으로 봅니다. 공식몰 가격 폭은 할인가부터 정가까지, 또는 용량·구성별 가장 낮은 값부터 높은 값까지입니다.

## 9. 활동: 매주 자료를 갱신하는 과정

```mermaid
flowchart TD
  A(["월·화요일 오전 9시쯤"]) --> T1{"테스트 통과"}
  T1 -- 아니요 --> STOP["멈춤<br>지금 사이트를 지킴"]
  T1 -- 예 --> F{"API에서 받기<br>최대 3번"}
  F -- 실패 --> OLD["지난 자료를 지키고<br>실패했다고 남김"]
  F -- 성공 --> NEW["새 자료 저장"]
  OLD --> T2{"다시 테스트 통과"}
  NEW --> T2
  T2 -- 아니요 --> STOP
  T2 -- 예 --> B["페이지 만들기"] --> D(["배포"])
```

## 10. 상태: 게임 한 판

```mermaid
stateDiagram-v2
  state "자료 받는 중" as Load
  state "느리다고 알림" as Slow
  state "못 받음" as Fail
  state "첫 화면" as Home
  state "가격 정하는 중" as Ask
  state "정답 공개" as Reveal
  state "한 판 끝" as Done
  [*] --> Load
  Load --> Slow : 3초 넘음
  Slow --> Home : 받음
  Load --> Home : 받음
  Load --> Fail : 오류
  Slow --> Fail : 오류
  Fail --> Load : 다시 불러오기
  Home --> Ask : 게임 시작
  Ask --> Reveal : 가격 제출
  Reveal --> Ask : 다음 제품
  Reveal --> Done : 5문제 끝, 기록 저장
  Done --> Ask : 다시 하기
  Done --> Home : 처음으로
```

게임 주소로 바로 들어오면 자료를 받은 뒤 첫 화면을 거치지 않고 문제가 나옵니다.

## 11. 화면 흐름

```mermaid
flowchart LR
  H["첫 화면<br>채점, 발견"] --> C["가격 확인<br>제품 84개 목록"]
  H --> P["게임"]
  C --> D["제품 상세"]
  C -.-> Q["GenRank.com<br>질문 페이지"]
  H --> D
  D --> M["제조사 공식몰"]
  D -.-> Q
  D --> P
  P --> D
  K["카테고리"] --> D
  D --> K
  K --> P
```

- 모든 화면 위에 같은 메뉴(채점 · 가격 찾기 · 게임)가 붙어 있고, 지금 있는 곳을 표시합니다.
- 뒤로 가면 보던 자리와 채점 결과가 그대로 있습니다.
- 게임 중에 제품을 보고 와도 같은 문제에서 이어집니다. 하던 판은 그 탭에만 적어 두고, 탭을 닫으면 사라집니다.
