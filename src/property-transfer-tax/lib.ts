/**
 * Korean Property Transfer Tax Calculator
 * Core calculation logic for transfer tax optimization
 */

import {
  PropertyInfo,
  HouseholdInfo,
  TransferConditions,
  TaxCalculationResult,
  TaxRateInfo,
  LongTermDeduction,
  NonTaxableJudgment,
  PropertyCountResult,
  Scenario,
  OptimizationRequest,
  OptimizationResult,
} from './types.js';

/**
 * 기본 세율표 (2026년 기준)
 * Basic tax rate table
 */
const BASIC_TAX_RATES = [
  { limit: 12000000, rate: 0.06, deduction: 0 },           // 1200만원 이하: 6%
  { limit: 46000000, rate: 0.15, deduction: 1080000 },    // 4600만원 이하: 15%
  { limit: 88000000, rate: 0.24, deduction: 5220000 },    // 8800만원 이하: 24%
  { limit: 150000000, rate: 0.35, deduction: 14900000 },  // 1억5천만원 이하: 35%
  { limit: 300000000, rate: 0.38, deduction: 19400000 },  // 3억원 이하: 38%
  { limit: 500000000, rate: 0.40, deduction: 25400000 },  // 5억원 이하: 40%
  { limit: 1000000000, rate: 0.42, deduction: 35400000 }, // 10억원 이하: 42%
  { limit: Infinity, rate: 0.45, deduction: 65400000 },   // 10억원 초과: 45%
];

/**
 * 2주택 이상 중과세율 (규제지역)
 * Heavy tax rate for 2+ homes in regulated areas
 */
const HEAVY_TAX_RATES = {
  twoHomes: 0.20,     // 2주택: 기본세율 + 20%p
  threeOrMore: 0.30,  // 3주택 이상: 기본세율 + 30%p
};

/**
 * 장기보유특별공제율
 * Long-term holding deduction rates
 */
const LONG_TERM_DEDUCTION_RATES = {
  general: {        // 일반: 보유기간 3년 이상, 연 2% (최대 30%)
    minYears: 3,
    ratePerYear: 0.02,
    maxRate: 0.30,
  },
  oneHome: {        // 1주택: 보유기간 3년 이상, 연 8% + 거주기간 연 8% (최대 80%)
    minYears: 3,
    holdingRatePerYear: 0.08,
    residenceRatePerYear: 0.08,
    maxRate: 0.80,
  },
  rental: {         // 임대사업자: 보유기간 3년 이상, 연 2% (최대 70%)
    minYears: 3,
    ratePerYear: 0.02,
    maxRate: 0.70,
  },
};

/**
 * PropertyTransferTaxCalculator 클래스
 */
export class PropertyTransferTaxCalculator {
  /**
   * 주택 수 산정
   * Calculate the number of countable properties
   */
  calculatePropertyCount(properties: PropertyInfo[], targetDate: string): PropertyCountResult {
    const countableProperties: PropertyInfo[] = [];
    const excludedProperties: PropertyInfo[] = [];
    const exclusionReasons: Record<string, string> = {};

    for (const property of properties) {
      // 상가는 주택수에 포함하지 않음
      if (property.type === 'commercial') {
        excludedProperties.push(property);
        exclusionReasons[property.id] = '상가는 주택 수에 포함되지 않음';
        continue;
      }

      // 양도일 기준 소유 여부 확인
      const purchaseDate = new Date(property.purchaseDate);
      const targetDateObj = new Date(targetDate);

      if (purchaseDate > targetDateObj) {
        excludedProperties.push(property);
        exclusionReasons[property.id] = '양도일 이후 취득한 주택';
        continue;
      }

      countableProperties.push(property);
    }

    return {
      totalCount: countableProperties.length,
      countableProperties,
      excludedProperties,
      exclusionReasons,
    };
  }

  /**
   * 비과세 판정
   * Determine if the property transfer is non-taxable
   */
  checkNonTaxable(
    property: PropertyInfo,
    household: HouseholdInfo,
    propertyCount: number,
    transferDate: string
  ): NonTaxableJudgment {
    const conditions = {
      isOneHomeOwner: propertyCount === 1,
      meetsResidencePeriod: false,
      meetsHoldingPeriod: false,
      meetsPriceLimit: false,
      isInRegulatedArea: property.locationType !== 'non_regulated',
    };

    // 보유기간 계산 (2년 이상)
    const holdingMonths = this.calculateMonthsBetween(property.purchaseDate, transferDate);
    conditions.meetsHoldingPeriod = holdingMonths >= 24;

    // 거주기간 계산 (2년 이상)
    if (property.residenceMonths !== undefined) {
      conditions.meetsResidencePeriod = property.residenceMonths >= 24;
    }

    // 가격 제한 (12억 이하)
    conditions.meetsPriceLimit = property.currentValue <= 1200000000;

    // 1주택 비과세 판정
    let isNonTaxable = false;
    let reason = '';

    if (conditions.isOneHomeOwner &&
        conditions.meetsHoldingPeriod &&
        conditions.meetsResidencePeriod &&
        conditions.meetsPriceLimit) {
      isNonTaxable = true;
      reason = '1주택자 비과세 요건 충족 (보유 2년 + 거주 2년 + 12억 이하)';
    } else if (conditions.isOneHomeOwner && !conditions.isInRegulatedArea &&
               conditions.meetsHoldingPeriod && conditions.meetsPriceLimit) {
      // 비규제지역은 거주요건 면제
      isNonTaxable = true;
      reason = '1주택자 비과세 요건 충족 (비규제지역, 보유 2년 + 12억 이하)';
    }

    return {
      isNonTaxable,
      reason: isNonTaxable ? reason : undefined,
      conditions,
    };
  }

  /**
   * 양도소득세 계산
   * Calculate transfer tax
   */
  calculateTransferTax(
    property: PropertyInfo,
    household: HouseholdInfo,
    transferConditions: TransferConditions,
    propertyCount: number
  ): TaxCalculationResult {
    // 비과세 판정
    const nonTaxableJudgment = this.checkNonTaxable(
      property,
      household,
      propertyCount,
      transferConditions.transferDate
    );

    if (nonTaxableJudgment.isNonTaxable) {
      return {
        transferPrice: transferConditions.expectedPrice,
        acquisitionCost: property.purchasePrice,
        necessaryExpenses: 0,
        capitalGain: 0,
        longTermDeduction: {
          isApplicable: false,
          holdingYears: 0,
          deductionRate: 0,
          deductionAmount: 0,
          deductionType: 'general',
        },
        taxableIncome: 0,
        taxRateInfo: {
          basicRate: 0,
          isHeavyTaxApplied: false,
          localIncomeTaxRate: 0,
        },
        calculatedTax: 0,
        localIncomeTax: 0,
        totalTax: 0,
        isNonTaxable: true,
        nonTaxableReason: nonTaxableJudgment.reason,
        netProceeds: transferConditions.expectedPrice - transferConditions.brokerageFee,
      };
    }

    // 1. 양도가액 및 취득가액
    const transferPrice = transferConditions.expectedPrice;
    const acquisitionCost = property.purchasePrice;

    // 2. 필요경비 계산
    const necessaryExpenses =
      (property.acquisitionTax || 0) +
      (property.improvementCosts || 0) +
      (property.brokerageFee || 0) +
      transferConditions.brokerageFee;

    // 3. 양도차익
    const capitalGain = transferPrice - acquisitionCost - necessaryExpenses;

    if (capitalGain <= 0) {
      // 양도차익이 없으면 세금 없음
      return {
        transferPrice,
        acquisitionCost,
        necessaryExpenses,
        capitalGain,
        longTermDeduction: {
          isApplicable: false,
          holdingYears: 0,
          deductionRate: 0,
          deductionAmount: 0,
          deductionType: 'general',
        },
        taxableIncome: 0,
        taxRateInfo: {
          basicRate: 0,
          isHeavyTaxApplied: false,
          localIncomeTaxRate: 0,
        },
        calculatedTax: 0,
        localIncomeTax: 0,
        totalTax: 0,
        isNonTaxable: false,
        netProceeds: transferPrice - transferConditions.brokerageFee,
      };
    }

    // 4. 장기보유특별공제 계산
    const longTermDeduction = this.calculateLongTermDeduction(
      property,
      transferConditions.transferDate,
      capitalGain,
      propertyCount
    );

    // 5. 과세표준
    const taxableIncome = Math.max(0, capitalGain - longTermDeduction.deductionAmount);

    // 6. 세율 결정
    const taxRateInfo = this.determineTaxRate(
      property,
      propertyCount,
      taxableIncome
    );

    // 7. 산출세액 계산
    let calculatedTax = 0;

    if (taxRateInfo.isHeavyTaxApplied && taxRateInfo.heavyTaxRate) {
      // 중과세 적용 (단일세율)
      calculatedTax = taxableIncome * taxRateInfo.heavyTaxRate;
    } else {
      // 누진세율 적용
      calculatedTax = this.calculateProgressiveTax(taxableIncome);
    }

    // 8. 지방소득세 (산출세액의 10%)
    const localIncomeTax = calculatedTax * 0.10;

    // 9. 총 납부세액
    const totalTax = calculatedTax + localIncomeTax;

    // 10. 실수령액
    const netProceeds = transferPrice - totalTax - transferConditions.brokerageFee;

    return {
      transferPrice,
      acquisitionCost,
      necessaryExpenses,
      capitalGain,
      longTermDeduction,
      taxableIncome,
      taxRateInfo,
      calculatedTax,
      localIncomeTax,
      totalTax,
      isNonTaxable: false,
      netProceeds,
    };
  }

  /**
   * 장기보유특별공제 계산
   */
  private calculateLongTermDeduction(
    property: PropertyInfo,
    transferDate: string,
    capitalGain: number,
    propertyCount: number
  ): LongTermDeduction {
    const holdingMonths = this.calculateMonthsBetween(property.purchaseDate, transferDate);
    const holdingYears = Math.floor(holdingMonths / 12);

    // 1주택자이고 거주한 경우
    if (propertyCount === 1 && property.residenceMonths && property.residenceMonths >= 24) {
      const residenceYears = Math.floor(property.residenceMonths / 12);

      if (holdingYears >= LONG_TERM_DEDUCTION_RATES.oneHome.minYears) {
        const holdingDeduction = Math.min(
          holdingYears * LONG_TERM_DEDUCTION_RATES.oneHome.holdingRatePerYear,
          0.40 // 보유기간 최대 40%
        );
        const residenceDeduction = Math.min(
          residenceYears * LONG_TERM_DEDUCTION_RATES.oneHome.residenceRatePerYear,
          0.40 // 거주기간 최대 40%
        );
        const deductionRate = Math.min(
          holdingDeduction + residenceDeduction,
          LONG_TERM_DEDUCTION_RATES.oneHome.maxRate
        );

        return {
          isApplicable: true,
          holdingYears,
          deductionRate,
          deductionAmount: Math.floor(capitalGain * deductionRate),
          deductionType: 'one_home',
        };
      }
    }

    // 임대사업자
    if (property.isRentalBusiness && holdingYears >= LONG_TERM_DEDUCTION_RATES.rental.minYears) {
      const deductionRate = Math.min(
        holdingYears * LONG_TERM_DEDUCTION_RATES.rental.ratePerYear,
        LONG_TERM_DEDUCTION_RATES.rental.maxRate
      );

      return {
        isApplicable: true,
        holdingYears,
        deductionRate,
        deductionAmount: Math.floor(capitalGain * deductionRate),
        deductionType: 'rental',
      };
    }

    // 일반 (다주택자 등)
    if (holdingYears >= LONG_TERM_DEDUCTION_RATES.general.minYears) {
      const deductionRate = Math.min(
        holdingYears * LONG_TERM_DEDUCTION_RATES.general.ratePerYear,
        LONG_TERM_DEDUCTION_RATES.general.maxRate
      );

      return {
        isApplicable: true,
        holdingYears,
        deductionRate,
        deductionAmount: Math.floor(capitalGain * deductionRate),
        deductionType: 'general',
      };
    }

    return {
      isApplicable: false,
      holdingYears,
      deductionRate: 0,
      deductionAmount: 0,
      deductionType: 'general',
    };
  }

  /**
   * 세율 결정 (중과세 여부 판단)
   */
  private determineTaxRate(
    property: PropertyInfo,
    propertyCount: number,
    taxableIncome: number
  ): TaxRateInfo {
    // 규제지역 다주택자 중과세 판정
    const isRegulated = property.locationType !== 'non_regulated';
    const isMultiHome = propertyCount >= 2;

    if (isRegulated && isMultiHome) {
      const heavyTaxRate = propertyCount === 2
        ? HEAVY_TAX_RATES.twoHomes
        : HEAVY_TAX_RATES.threeOrMore;

      // 기본세율 계산
      const basicRate = this.getBasicRate(taxableIncome);

      return {
        basicRate,
        heavyTaxRate: basicRate + heavyTaxRate,
        isHeavyTaxApplied: true,
        localIncomeTaxRate: 0.10,
      };
    }

    // 일반 과세
    return {
      basicRate: this.getBasicRate(taxableIncome),
      isHeavyTaxApplied: false,
      localIncomeTaxRate: 0.10,
    };
  }

  /**
   * 기본세율 조회
   */
  private getBasicRate(taxableIncome: number): number {
    for (const bracket of BASIC_TAX_RATES) {
      if (taxableIncome <= bracket.limit) {
        return bracket.rate;
      }
    }
    return BASIC_TAX_RATES[BASIC_TAX_RATES.length - 1].rate;
  }

  /**
   * 누진세 계산
   */
  private calculateProgressiveTax(taxableIncome: number): number {
    for (const bracket of BASIC_TAX_RATES) {
      if (taxableIncome <= bracket.limit) {
        return Math.floor(taxableIncome * bracket.rate - bracket.deduction);
      }
    }
    const lastBracket = BASIC_TAX_RATES[BASIC_TAX_RATES.length - 1];
    return Math.floor(taxableIncome * lastBracket.rate - lastBracket.deduction);
  }

  /**
   * 날짜 간 개월 수 계산
   */
  private calculateMonthsBetween(startDate: string, endDate: string): number {
    const start = new Date(startDate);
    const end = new Date(endDate);

    const months = (end.getFullYear() - start.getFullYear()) * 12 +
                   (end.getMonth() - start.getMonth());

    return Math.max(0, months);
  }

  /**
   * 최적화 시나리오 생성
   */
  generateOptimizationScenarios(request: OptimizationRequest): OptimizationResult {
    const scenarios: Scenario[] = [];

    // TODO: 다양한 시나리오 생성 로직 구현
    // 1. 빠른 순서대로 매도
    // 2. 세금 최소화 순서
    // 3. 1주택 비과세 활용 시나리오
    // 등등...

    // 현재는 간단한 예시만 반환
    const recommendedScenarioId = 'scenario-1';

    return {
      scenarios,
      recommendedScenarioId,
      comparisonSummary: {
        maxTaxSavings: 0,
        maxNetProceeds: 0,
        fastestTimeframe: '즉시',
      },
    };
  }
}
