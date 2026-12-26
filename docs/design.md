# 설계 다이어그램

[README로 돌아가기](../README.md) · [요구사항 명세와 기능점수](requirements.md)

FR 번호는 [요구사항 명세](requirements.md)의 기능 번호입니다.

## 1. 유스케이스: 누가 무엇을 하나

```mermaid
flowchart LR
  U(["사려는 사람"])
  G(["GitHub Actions<br>매주 월·화"])
  subgraph S["AI보다 잘 맞혀?"]
    A("AI 답 채점하기<br>FR-01, 02")
    B("다시 물을 질문 복사하기<br>FR-03")
    C("제품 찾고 가격 비교하기<br>FR-04~06")
    D("담아 두고 변화 보기<br>FR-07, 08")
    E("AI와 가격 맞히기<br>FR-09~12")
    F("찾은 사실 보기<br>FR-13, 14")
    H("새 측정 받기<br>FR-15, 16")
  end
  API[("GenRank.com API")]
  U --- A & B & C & D & E & F
  G --- H
  H --- API
```

## 2. 구성: 무엇이 어디에서 도나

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
    P["정적 페이지 71쪽"]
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

## 3. 순서: 붙여 넣으면 채점되기까지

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
  loop 제품 64개마다
    G->>R: 이 제품의 가격이 있나
    R-->>G: 가격과 줄 번호, 없거나 헷갈리면 없음
  end
  G-->>M: 맞음, 공식몰과 다름, 확인 못 함
  M-->>U: 채점한 답과 공식몰 링크
  U->>M: AI에게 다시 묻기
  M-->>U: 질문을 복사함
```

## 4. 활동: 가격 하나를 채점하는 규칙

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

## 5. 활동: 매주 자료를 갱신하는 과정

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
