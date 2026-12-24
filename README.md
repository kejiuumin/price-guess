# AI보다 잘 맞혀?

진짜 파는 제품의 공식몰 가격을 맞히는 게임입니다. AI가 말한 가격보다 정답에 가까우면 이깁니다.
결제하기 전에 "AI가 말한 이 가격, 맞나?" 싶을 때 제품별로 확인할 수도 있습니다.

| 메인 | 제품 페이지 |
|---|---|
| ![메인 화면](docs/home.png) | ![라미 사파리 만년필 가격 확인](docs/product.png) |

## GenRank.com API를 쓰는 곳

호출 코드: [`scripts/fetch-genrank.mjs`](scripts/fetch-genrank.mjs)

| API 경로 | 쓰는 곳 |
|---|---|
| `GET /api/v2/questions/results?slugs=…&language=ko` | AI 답변 원문. 여기서 뽑은 가격이 게임의 상대이자 모든 페이지의 "AI가 말한 가격"입니다 |
| `GET /api/v2/categories?language=ko` | 분야 이름과 GenRank.com 분야 페이지 링크 |

1. 질문 31개의 AI 답변 원문을 API로 받습니다.
2. [`scripts/extract.mjs`](scripts/extract.mjs)가 답변 문장에서 그 제품의 가격만 골라냅니다.
3. 결과를 `data/ai-prices.json`에 저장하고 정적 페이지를 만듭니다. API 키가 브라우저에 드러나지 않게 하려고 화면에서 직접 부르지 않습니다.
4. [`site.yml`](.github/workflows/site.yml)이 매주 월·화요일에 1~3을 다시 실행해 새 주 측정을 반영합니다.

## 실행 방법

Node.js 24 이상이 필요하고, 설치할 패키지는 없습니다.

```sh
npm start                              # http://localhost:5178
npm test
GENRANK_API_KEY=발급받은키 npm run update   # API에서 새로 받기
```

## 가격 기준

- **정답**: `data/products.json`. 2026-12-24에 제조사 공식몰을 직접 열어 확인한 판매가입니다. 카드·쿠폰·회원 할인은 뺐습니다.
- **AI 가격**: "31만 원대"는 31만 5천원으로, "29만~31만 원"은 30만원으로 읽습니다. 최저가·할인가라고 말한 가격은 쓰지 않습니다. 같은 AI가 여러 번 말하면 먼저 평균을 내고, 그다음 AI끼리 평균을 냅니다.
- **승패**: 정답에 더 가까운 쪽이 이깁니다. 두 오차의 차이가 정답의 1% 이내면 무승부입니다.

## 자료를 비교해 알게 된 것

AI가 "공식" 가격이라고 말한 21번은 공식몰과 평균 1.4% 차이였고, 그런 말 없이 가격만 말한 33번은 평균 13.2% 차이였습니다 (2026-12-20 주, 제품 30개).
제품을 직접 골랐기 때문에 전체 AI 답변을 대표하지는 않습니다.

출처: GenRank.com
