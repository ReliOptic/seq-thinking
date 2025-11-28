# Korean Property Transfer Tax MCP Server

한국 부동산 양도소득세 계산 및 최적화를 위한 MCP 서버

An MCP server for calculating and optimizing Korean property transfer tax for multi-home owners.

## 개요 (Overview)

이 MCP 서버는 한국의 다주택자를 위한 양도소득세 계산 및 최적 매도 전략을 제공합니다.

This MCP server provides transfer tax calculation and optimal selling strategies for multi-home owners in Korea, based on 2026 tax laws.

### 주요 기능 (Key Features)

- **양도소득세 계산**: 주택 양도 시 발생하는 세금을 정확하게 계산
- **비과세 판정**: 1주택자 비과세 요건 충족 여부 확인
- **주택 수 산정**: 세법상 주택 수를 정확하게 계산
- **최적화 전략**: 다주택자의 세금 최소화 매도 전략 제안

### 지원 기능 (Supported Features)

- ✅ 기본세율 및 누진세 계산
- ✅ 규제지역 다주택자 중과세율 적용
- ✅ 장기보유특별공제 (일반/1주택/임대사업자)
- ✅ 1주택자 비과세 판정
- ✅ 임대사업자 세제혜택 계산
- ✅ 주택 수 산정 로직
- 🚧 최적화 시나리오 생성 (개발 중)

## 설치 (Installation)

### NPM을 통한 설치

```bash
npm install @modelcontextprotocol/server-property-transfer-tax
```

### 소스에서 빌드

```bash
cd src/property-transfer-tax
npm install
npm run build
```

## 사용법 (Usage)

### Claude Desktop에서 사용

`claude_desktop_config.json` 파일에 다음을 추가:

```json
{
  "mcpServers": {
    "property-transfer-tax": {
      "command": "node",
      "args": ["/path/to/dist/index.js"]
    }
  }
}
```

### 제공되는 도구 (Available Tools)

#### 1. `calculate_transfer_tax`

특정 주택의 양도소득세를 계산합니다.

**입력**:
- `property`: 주택 정보 (유형, 위치, 취득/양도 정보 등)
- `household`: 세대 정보 (배우자, 부양가족, 소득)
- `transferConditions`: 양도 조건 (예상가, 날짜, 수수료)
- `propertyCount`: 현재 보유 주택 수

**출력**:
- 양도차익 계산
- 장기보유특별공제
- 세율 (기본세율 또는 중과세율)
- 총 납부세액 및 실수령액

**예시**:
```typescript
{
  "property": {
    "id": "apt-001",
    "name": "서울 강남구 아파트",
    "type": "apt",
    "locationType": "regulated",
    "address": "서울특별시 강남구",
    "purchaseDate": "2020-01-01",
    "purchasePrice": 800000000,
    "acquisitionTax": 24000000,
    "currentValue": 1000000000,
    "isMainResidence": true,
    "residenceMonths": 36,
    "isRentalBusiness": false
  },
  "household": {
    "hasSpouse": true,
    "dependents": 2,
    "annualIncome": 80000000
  },
  "transferConditions": {
    "propertyId": "apt-001",
    "transferDate": "2024-12-31",
    "expectedPrice": 1000000000,
    "brokerageFee": 5000000
  },
  "propertyCount": 1
}
```

#### 2. `check_non_taxable`

1주택자 비과세 요건 충족 여부를 확인합니다.

**비과세 요건**:
- 1주택자
- 보유기간 2년 이상
- 거주기간 2년 이상 (비규제지역은 면제)
- 가격 12억원 이하

#### 3. `calculate_property_count`

세법상 주택 수를 계산합니다.

**제외 대상**:
- 상가 (commercial 타입)
- 양도일 이후 취득한 주택

#### 4. `optimize_transfer_strategy`

다주택자의 최적 매도 전략을 생성합니다. (개발 중)

**전략 유형**:
- 순차적 매도 전략
- 타이밍 최적화
- 1주택 비과세 활용 전략
- 임대사업자 혜택 활용

## 세법 기준 (Tax Law Reference)

이 서버는 **2026년 한국 세법**을 기준으로 합니다.

### 기본세율 (Basic Tax Rates)

| 과세표준 | 세율 | 누진공제 |
|---------|------|---------|
| 1,200만원 이하 | 6% | - |
| 4,600만원 이하 | 15% | 108만원 |
| 8,800만원 이하 | 24% | 522만원 |
| 1.5억원 이하 | 35% | 1,490만원 |
| 3억원 이하 | 38% | 1,940만원 |
| 5억원 이하 | 40% | 2,540만원 |
| 10억원 이하 | 42% | 3,540만원 |
| 10억원 초과 | 45% | 6,540만원 |

### 중과세율 (Heavy Tax Rates for Multi-homes in Regulated Areas)

- **2주택**: 기본세율 + 20%p
- **3주택 이상**: 기본세율 + 30%p

### 장기보유특별공제 (Long-term Holding Deduction)

#### 일반 (General)
- 보유기간 3년 이상
- 연 2% (최대 30%)

#### 1주택 (One Home)
- 보유기간 3년 이상: 연 8%
- 거주기간: 연 8%
- **최대 80%**

#### 임대사업자 (Rental Business)
- 보유기간 3년 이상
- 연 2% (최대 70%)

## 개발 (Development)

### 빌드

```bash
npm run build
```

### 테스트

```bash
npm test
```

### Watch 모드

```bash
npm run watch
```

## 라이선스 (License)

MIT

## 기여 (Contributing)

이슈와 풀 리퀘스트를 환영합니다!

Issues and pull requests are welcome!

## 주의사항 (Disclaimer)

이 서버는 **참고용**이며, 실제 세금 계산은 세무 전문가와 상담하시기 바랍니다.

This server is for **reference purposes only**. Please consult with tax professionals for actual tax calculations.

## 참고 자료 (References)

- [국세청 홈택스](https://www.hometax.go.kr/)
- 소득세법 제95조 (양도소득세 과세표준)
- 소득세법 제104조 (장기보유특별공제)
