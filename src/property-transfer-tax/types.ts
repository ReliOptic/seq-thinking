/**
 * Korean Property Transfer Tax Calculation Types
 * Based on 2026 Tax Law
 */

/**
 * 주택 유형 (Property Type)
 */
export type PropertyType =
  | 'apt'           // 아파트
  | 'officetel'     // 오피스텔
  | 'villa'         // 빌라/연립
  | 'detached'      // 단독주택
  | 'commercial';   // 상가

/**
 * 지역 유형 (Location Type)
 */
export type LocationType =
  | 'regulated'     // 규제지역 (조정대상지역)
  | 'speculative'   // 투기과열지구
  | 'non_regulated';// 비규제지역

/**
 * 주택 정보 (Property Information)
 */
export interface PropertyInfo {
  id: string;
  name: string;                    // 주택 명칭
  type: PropertyType;              // 주택 유형
  locationType: LocationType;      // 지역 유형
  address: string;                 // 주소

  // 취득 정보
  purchaseDate: string;            // 취득일 (YYYY-MM-DD)
  purchasePrice: number;           // 취득가액 (원)
  acquisitionTax: number;          // 취득세

  // 현재 정보
  currentValue: number;            // 현재 시가 (원)

  // 거주 정보
  isMainResidence: boolean;        // 주택 여부
  residenceStartDate?: string;     // 거주 시작일
  residenceEndDate?: string;       // 거주 종료일
  residenceMonths?: number;        // 총 거주기간 (개월)

  // 임대사업자 정보
  isRentalBusiness: boolean;       // 임대사업자 등록 여부
  rentalRegistrationDate?: string; // 임대사업자 등록일
  rentalType?: '10year' | '6year'; // 임대 유형
  rentalMonthlyIncome?: number;    // 월 임대료

  // 대출 정보
  loanAmount?: number;             // 대출 잔액

  // 기타 비용
  improvementCosts?: number;       // 자본적 지출 (리모델링 등)
  brokerageFee?: number;           // 중개수수료
}

/**
 * 세대 정보 (Household Information)
 */
export interface HouseholdInfo {
  hasSpouse: boolean;              // 배우자 유무
  dependents: number;              // 부양가족 수
  annualIncome: number;            // 연간 소득 (원)

  // 세대 분리 정보
  householdSeparation?: {
    isSeparated: boolean;          // 세대분리 여부
    separationDate?: string;       // 세대분리 날짜
  };
}

/**
 * 양도 조건 (Transfer Conditions)
 */
export interface TransferConditions {
  propertyId: string;              // 양도할 주택 ID
  transferDate: string;            // 양도 예정일 (YYYY-MM-DD)
  expectedPrice: number;           // 양도 예상가 (원)
  brokerageFee: number;            // 중개수수료
}

/**
 * 세율 정보 (Tax Rate Information)
 */
export interface TaxRateInfo {
  basicRate: number;               // 기본세율 (%)
  heavyTaxRate?: number;           // 중과세율 (%)
  isHeavyTaxApplied: boolean;      // 중과세 적용 여부
  localIncomeTaxRate: number;      // 지방소득세율 (%) - 통상 10%
}

/**
 * 장기보유특별공제 (Long-term Holding Deduction)
 */
export interface LongTermDeduction {
  isApplicable: boolean;           // 적용 가능 여부
  holdingYears: number;            // 보유기간 (년)
  deductionRate: number;           // 공제율 (%)
  deductionAmount: number;         // 공제액 (원)
  deductionType: 'general' | 'one_home' | 'rental'; // 공제 유형
}

/**
 * 세금 계산 결과 (Tax Calculation Result)
 */
export interface TaxCalculationResult {
  // 양도가액 계산
  transferPrice: number;           // 양도가액
  acquisitionCost: number;         // 취득가액
  necessaryExpenses: number;       // 필요경비 (취득세, 자본적지출, 중개수수료 등)

  // 양도차익
  capitalGain: number;             // 양도차익 = 양도가액 - 취득가액 - 필요경비

  // 장기보유특별공제
  longTermDeduction: LongTermDeduction;

  // 과세표준
  taxableIncome: number;           // 과세표준 = 양도차익 - 장기보유특별공제

  // 세율 정보
  taxRateInfo: TaxRateInfo;

  // 세액 계산
  calculatedTax: number;           // 산출세액
  localIncomeTax: number;          // 지방소득세 (산출세액의 10%)
  totalTax: number;                // 총 납부세액

  // 기타 정보
  isNonTaxable: boolean;           // 비과세 적용 여부
  nonTaxableReason?: string;       // 비과세 사유

  // 실수령액
  netProceeds: number;             // 실수령액 = 양도가액 - 총납부세액 - 중개수수료
}

/**
 * 시나리오 (Scenario)
 */
export interface Scenario {
  id: string;
  name: string;
  description: string;
  propertySequence: TransferConditions[];  // 양도 순서
  totalTax: number;                        // 총 세금
  totalNetProceeds: number;                // 총 실수령액
  estimatedTimeframe: string;              // 예상 소요기간
  results: TaxCalculationResult[];         // 각 양도 건별 계산 결과
  warnings?: string[];                     // 주의사항
  recommendations?: string[];              // 권장사항
}

/**
 * 최적화 요청 (Optimization Request)
 */
export interface OptimizationRequest {
  household: HouseholdInfo;
  properties: PropertyInfo[];
  constraints?: {
    maxTimeframe?: number;         // 최대 기간 제약 (개월)
    minMonthlyIncome?: number;     // 최소 월 수입 요구사항
    mustSellFirst?: string[];      // 우선 매도 필요 주택 ID
  };
}

/**
 * 최적화 결과 (Optimization Result)
 */
export interface OptimizationResult {
  scenarios: Scenario[];
  recommendedScenarioId: string;
  comparisonSummary: {
    maxTaxSavings: number;
    maxNetProceeds: number;
    fastestTimeframe: string;
  };
}

/**
 * 비과세 판정 결과 (Non-taxable Judgment)
 */
export interface NonTaxableJudgment {
  isNonTaxable: boolean;
  reason?: string;
  conditions: {
    isOneHomeOwner: boolean;       // 1주택자 여부
    meetsResidencePeriod: boolean; // 거주기간 충족 (2년)
    meetsHoldingPeriod: boolean;   // 보유기간 충족 (2년)
    meetsPriceLimit: boolean;      // 가격 제한 충족 (12억 이하)
    isInRegulatedArea: boolean;    // 규제지역 여부
  };
}

/**
 * 주택 수 산정 결과 (Property Count Calculation)
 */
export interface PropertyCountResult {
  totalCount: number;
  countableProperties: PropertyInfo[];
  excludedProperties: PropertyInfo[];
  exclusionReasons: Record<string, string>;
}
