#!/usr/bin/env node

/**
 * Korean Property Transfer Tax MCP Server
 * Provides tools for calculating and optimizing property transfer tax for multi-home owners
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { PropertyTransferTaxCalculator } from './lib.js';
import type {
  PropertyInfo,
  HouseholdInfo,
  TransferConditions,
  OptimizationRequest,
} from './types.js';

const calculator = new PropertyTransferTaxCalculator();

/**
 * MCP Tools 정의
 */

const CALCULATE_TAX_TOOL: Tool = {
  name: "calculate_transfer_tax",
  description: `Calculate Korean property transfer tax for a specific property.

This tool calculates the transfer tax based on:
- Property information (type, location, purchase/transfer details)
- Household information (spouse, dependents, income)
- Current property count (for determining multi-home tax)
- Transfer conditions (expected price, date, fees)

Returns detailed calculation including:
- Capital gain calculation
- Long-term holding deduction
- Tax rate (basic or heavy tax for multi-homes in regulated areas)
- Total tax and net proceeds

Use this when you need to calculate tax for a single property transfer.`,
  inputSchema: {
    type: "object",
    properties: {
      property: {
        type: "object",
        description: "Property information",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          type: {
            type: "string",
            enum: ["apt", "officetel", "villa", "detached", "commercial"]
          },
          locationType: {
            type: "string",
            enum: ["regulated", "speculative", "non_regulated"]
          },
          address: { type: "string" },
          purchaseDate: { type: "string", description: "Format: YYYY-MM-DD" },
          purchasePrice: { type: "number" },
          acquisitionTax: { type: "number" },
          currentValue: { type: "number" },
          isMainResidence: { type: "boolean" },
          residenceMonths: { type: "number" },
          isRentalBusiness: { type: "boolean" },
          improvementCosts: { type: "number" },
          brokerageFee: { type: "number" },
        },
        required: ["id", "name", "type", "locationType", "address", "purchaseDate", "purchasePrice", "currentValue", "isMainResidence", "isRentalBusiness"]
      },
      household: {
        type: "object",
        description: "Household information",
        properties: {
          hasSpouse: { type: "boolean" },
          dependents: { type: "number" },
          annualIncome: { type: "number" },
        },
        required: ["hasSpouse", "dependents", "annualIncome"]
      },
      transferConditions: {
        type: "object",
        description: "Transfer conditions",
        properties: {
          propertyId: { type: "string" },
          transferDate: { type: "string", description: "Format: YYYY-MM-DD" },
          expectedPrice: { type: "number" },
          brokerageFee: { type: "number" },
        },
        required: ["propertyId", "transferDate", "expectedPrice", "brokerageFee"]
      },
      propertyCount: {
        type: "number",
        description: "Total number of properties owned (for multi-home tax determination)"
      },
    },
    required: ["property", "household", "transferConditions", "propertyCount"]
  }
};

const CHECK_NON_TAXABLE_TOOL: Tool = {
  name: "check_non_taxable",
  description: `Check if a property transfer qualifies for non-taxable status (비과세).

In Korea, one-home owners may be exempt from transfer tax if they meet:
- Ownership period: 2+ years
- Residence period: 2+ years (waived for non-regulated areas)
- Price limit: ≤1.2 billion KRW
- One-home owner status

Returns:
- Whether the property qualifies for non-taxable status
- Detailed condition checks
- Reason for qualification or disqualification

Use this to quickly check if a property qualifies for tax exemption.`,
  inputSchema: {
    type: "object",
    properties: {
      property: {
        type: "object",
        description: "Property information (same structure as calculate_transfer_tax)",
      },
      household: {
        type: "object",
        description: "Household information",
      },
      propertyCount: {
        type: "number",
        description: "Total number of properties owned"
      },
      transferDate: {
        type: "string",
        description: "Transfer date (YYYY-MM-DD)"
      },
    },
    required: ["property", "household", "propertyCount", "transferDate"]
  }
};

const CALCULATE_PROPERTY_COUNT_TOOL: Tool = {
  name: "calculate_property_count",
  description: `Calculate the number of countable properties for tax purposes.

Not all properties count toward the multi-home tax calculation:
- Commercial properties are excluded
- Properties acquired after the transfer date are excluded
- Certain rental business properties may have special rules

Returns:
- Total countable properties
- List of included properties
- List of excluded properties with reasons

Use this to determine the correct property count before tax calculation.`,
  inputSchema: {
    type: "object",
    properties: {
      properties: {
        type: "array",
        description: "Array of all properties owned",
        items: { type: "object" }
      },
      targetDate: {
        type: "string",
        description: "Target date for counting (usually transfer date, YYYY-MM-DD)"
      },
    },
    required: ["properties", "targetDate"]
  }
};

const OPTIMIZE_TRANSFER_STRATEGY_TOOL: Tool = {
  name: "optimize_transfer_strategy",
  description: `Generate optimized transfer strategies for multi-home owners.

This tool analyzes all properties and generates multiple scenarios to minimize tax:
- Sequential transfer strategies
- Timing optimization
- One-home tax exemption strategies
- Rental business benefit utilization

Returns:
- Multiple scenarios with detailed calculations
- Recommended scenario
- Comparison summary (tax savings, net proceeds, timeframe)

Use this for comprehensive multi-property transfer planning.`,
  inputSchema: {
    type: "object",
    properties: {
      household: {
        type: "object",
        description: "Household information",
      },
      properties: {
        type: "array",
        description: "Array of all properties",
        items: { type: "object" }
      },
      constraints: {
        type: "object",
        description: "Optional constraints",
        properties: {
          maxTimeframe: { type: "number", description: "Maximum timeframe in months" },
          minMonthlyIncome: { type: "number", description: "Minimum monthly income requirement" },
          mustSellFirst: {
            type: "array",
            items: { type: "string" },
            description: "Property IDs that must be sold first"
          },
        }
      },
    },
    required: ["household", "properties"]
  }
};

/**
 * MCP 서버 설정
 */
const server = new Server(
  {
    name: "property-transfer-tax-server",
    version: "0.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

/**
 * Tools 리스트 핸들러
 */
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    CALCULATE_TAX_TOOL,
    CHECK_NON_TAXABLE_TOOL,
    CALCULATE_PROPERTY_COUNT_TOOL,
    OPTIMIZE_TRANSFER_STRATEGY_TOOL,
  ],
}));

/**
 * Tool 실행 핸들러
 */
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  try {
    const { name, arguments: args } = request.params;

    switch (name) {
      case "calculate_transfer_tax": {
        const { property, household, transferConditions, propertyCount } = args as {
          property: PropertyInfo;
          household: HouseholdInfo;
          transferConditions: TransferConditions;
          propertyCount: number;
        };

        const result = calculator.calculateTransferTax(
          property,
          household,
          transferConditions,
          propertyCount
        );

        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      case "check_non_taxable": {
        const { property, household, propertyCount, transferDate } = args as {
          property: PropertyInfo;
          household: HouseholdInfo;
          propertyCount: number;
          transferDate: string;
        };

        const result = calculator.checkNonTaxable(
          property,
          household,
          propertyCount,
          transferDate
        );

        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      case "calculate_property_count": {
        const { properties, targetDate } = args as {
          properties: PropertyInfo[];
          targetDate: string;
        };

        const result = calculator.calculatePropertyCount(properties, targetDate);

        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      case "optimize_transfer_strategy": {
        const request = args as unknown as OptimizationRequest;
        const result = calculator.generateOptimizationScenarios(request);

        return {
          content: [{
            type: "text",
            text: JSON.stringify(result, null, 2)
          }]
        };
      }

      default:
        return {
          content: [{
            type: "text",
            text: `Unknown tool: ${name}`
          }],
          isError: true
        };
    }
  } catch (error) {
    return {
      content: [{
        type: "text",
        text: `Error: ${error instanceof Error ? error.message : String(error)}`
      }],
      isError: true
    };
  }
});

/**
 * 서버 실행
 */
async function runServer() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Korean Property Transfer Tax MCP Server running on stdio");
}

runServer().catch((error) => {
  console.error("Fatal error running server:", error);
  process.exit(1);
});
