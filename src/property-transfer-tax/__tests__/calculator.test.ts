import { describe, it, expect } from 'vitest';
import { PropertyTransferTaxCalculator } from '../lib.js';
import type { PropertyInfo, HouseholdInfo, TransferConditions } from '../types.js';

describe('PropertyTransferTaxCalculator', () => {
  const calculator = new PropertyTransferTaxCalculator();

  describe('calculatePropertyCount', () => {
    it('should count only residential properties', () => {
      const properties: PropertyInfo[] = [
        {
          id: '1',
          name: 'Apartment',
          type: 'apt',
          locationType: 'regulated',
          address: 'Seoul',
          purchaseDate: '2020-01-01',
          purchasePrice: 500000000,
          acquisitionTax: 15000000,
          currentValue: 600000000,
          isMainResidence: true,
          isRentalBusiness: false,
        },
        {
          id: '2',
          name: 'Commercial',
          type: 'commercial',
          locationType: 'non_regulated',
          address: 'Seoul',
          purchaseDate: '2019-01-01',
          purchasePrice: 300000000,
          acquisitionTax: 9000000,
          currentValue: 350000000,
          isMainResidence: false,
          isRentalBusiness: false,
        },
      ];

      const result = calculator.calculatePropertyCount(properties, '2024-01-01');

      expect(result.totalCount).toBe(1);
      expect(result.countableProperties).toHaveLength(1);
      expect(result.excludedProperties).toHaveLength(1);
      expect(result.exclusionReasons['2']).toContain('상가');
    });

    it('should exclude properties acquired after target date', () => {
      const properties: PropertyInfo[] = [
        {
          id: '1',
          name: 'Apartment 1',
          type: 'apt',
          locationType: 'regulated',
          address: 'Seoul',
          purchaseDate: '2020-01-01',
          purchasePrice: 500000000,
          acquisitionTax: 15000000,
          currentValue: 600000000,
          isMainResidence: true,
          isRentalBusiness: false,
        },
        {
          id: '2',
          name: 'Apartment 2',
          type: 'apt',
          locationType: 'regulated',
          address: 'Seoul',
          purchaseDate: '2025-01-01',
          purchasePrice: 700000000,
          acquisitionTax: 21000000,
          currentValue: 700000000,
          isMainResidence: false,
          isRentalBusiness: false,
        },
      ];

      const result = calculator.calculatePropertyCount(properties, '2024-06-01');

      expect(result.totalCount).toBe(1);
      expect(result.excludedProperties).toHaveLength(1);
      expect(result.exclusionReasons['2']).toContain('양도일 이후');
    });
  });

  describe('checkNonTaxable', () => {
    const household: HouseholdInfo = {
      hasSpouse: true,
      dependents: 2,
      annualIncome: 80000000,
    };

    it('should qualify for non-taxable if all conditions are met', () => {
      const property: PropertyInfo = {
        id: '1',
        name: 'One Home',
        type: 'apt',
        locationType: 'regulated',
        address: 'Seoul',
        purchaseDate: '2020-01-01',
        purchasePrice: 500000000,
        acquisitionTax: 15000000,
        currentValue: 1000000000, // Under 1.2 billion
        isMainResidence: true,
        residenceMonths: 36, // 3 years
        isRentalBusiness: false,
      };

      const result = calculator.checkNonTaxable(property, household, 1, '2024-01-01');

      expect(result.isNonTaxable).toBe(true);
      expect(result.conditions.isOneHomeOwner).toBe(true);
      expect(result.conditions.meetsHoldingPeriod).toBe(true);
      expect(result.conditions.meetsResidencePeriod).toBe(true);
      expect(result.conditions.meetsPriceLimit).toBe(true);
    });

    it('should not qualify if price exceeds 1.2 billion', () => {
      const property: PropertyInfo = {
        id: '1',
        name: 'Expensive Home',
        type: 'apt',
        locationType: 'regulated',
        address: 'Seoul',
        purchaseDate: '2020-01-01',
        purchasePrice: 1000000000,
        acquisitionTax: 30000000,
        currentValue: 1500000000, // Over 1.2 billion
        isMainResidence: true,
        residenceMonths: 36,
        isRentalBusiness: false,
      };

      const result = calculator.checkNonTaxable(property, household, 1, '2024-01-01');

      expect(result.isNonTaxable).toBe(false);
      expect(result.conditions.meetsPriceLimit).toBe(false);
    });

    it('should not qualify for multi-home owners', () => {
      const property: PropertyInfo = {
        id: '1',
        name: 'One of Many',
        type: 'apt',
        locationType: 'regulated',
        address: 'Seoul',
        purchaseDate: '2020-01-01',
        purchasePrice: 500000000,
        acquisitionTax: 15000000,
        currentValue: 1000000000,
        isMainResidence: true,
        residenceMonths: 36,
        isRentalBusiness: false,
      };

      const result = calculator.checkNonTaxable(property, household, 2, '2024-01-01');

      expect(result.isNonTaxable).toBe(false);
      expect(result.conditions.isOneHomeOwner).toBe(false);
    });
  });

  describe('calculateTransferTax', () => {
    const household: HouseholdInfo = {
      hasSpouse: true,
      dependents: 2,
      annualIncome: 80000000,
    };

    it('should calculate tax correctly for one-home owner (non-taxable)', () => {
      const property: PropertyInfo = {
        id: '1',
        name: 'One Home',
        type: 'apt',
        locationType: 'regulated',
        address: 'Seoul',
        purchaseDate: '2020-01-01',
        purchasePrice: 500000000,
        acquisitionTax: 15000000,
        currentValue: 1000000000,
        isMainResidence: true,
        residenceMonths: 36,
        isRentalBusiness: false,
      };

      const transferConditions: TransferConditions = {
        propertyId: '1',
        transferDate: '2024-01-01',
        expectedPrice: 1000000000,
        brokerageFee: 5000000,
      };

      const result = calculator.calculateTransferTax(property, household, transferConditions, 1);

      expect(result.isNonTaxable).toBe(true);
      expect(result.totalTax).toBe(0);
      expect(result.netProceeds).toBe(1000000000 - 5000000);
    });

    it('should apply heavy tax for multi-home in regulated area', () => {
      const property: PropertyInfo = {
        id: '1',
        name: 'Second Home',
        type: 'apt',
        locationType: 'regulated',
        address: 'Seoul',
        purchaseDate: '2020-01-01',
        purchasePrice: 500000000,
        acquisitionTax: 15000000,
        currentValue: 1000000000,
        isMainResidence: false,
        isRentalBusiness: false,
      };

      const transferConditions: TransferConditions = {
        propertyId: '1',
        transferDate: '2024-01-01',
        expectedPrice: 1000000000,
        brokerageFee: 5000000,
      };

      const result = calculator.calculateTransferTax(property, household, transferConditions, 2);

      expect(result.isNonTaxable).toBe(false);
      expect(result.taxRateInfo.isHeavyTaxApplied).toBe(true);
      expect(result.taxRateInfo.heavyTaxRate).toBeGreaterThan(result.taxRateInfo.basicRate);
      expect(result.totalTax).toBeGreaterThan(0);
    });

    it('should not charge tax if no capital gain', () => {
      const property: PropertyInfo = {
        id: '1',
        name: 'Loss Property',
        type: 'apt',
        locationType: 'non_regulated',
        address: 'Seoul',
        purchaseDate: '2020-01-01',
        purchasePrice: 500000000,
        acquisitionTax: 15000000,
        currentValue: 400000000,
        isMainResidence: false,
        isRentalBusiness: false,
      };

      const transferConditions: TransferConditions = {
        propertyId: '1',
        transferDate: '2024-01-01',
        expectedPrice: 400000000,
        brokerageFee: 5000000,
      };

      const result = calculator.calculateTransferTax(property, household, transferConditions, 1);

      expect(result.capitalGain).toBeLessThanOrEqual(0);
      expect(result.totalTax).toBe(0);
    });
  });
});
