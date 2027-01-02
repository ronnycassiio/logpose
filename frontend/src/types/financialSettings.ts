export type PaymentScope = "all" | "card" | "pix" | "boleto";
export type TaxScope = "all" | "currency" | "accounts";
export type Recurrence = "none" | "monthly" | "yearly";

export interface MetaTax {
  id?: number;
  scope: TaxScope;
  currency: "BRL" | null;
  account_ids: number[];
  rate: string;
  /** invoice: sobre o total da fatura da Meta; spend: direto sobre o gasto. */
  base: "invoice" | "spend";
}

export interface SaleFee {
  id?: number;
  name: string;
  method: PaymentScope;
  basis: "gross" | "commission";
  type: "percentage" | "fixed";
  value: string;
  included_in_commission: boolean;
}

export interface ProductCostProfile {
  source_name: string;
  display_name: string;
  recurrence: Recurrence;
  amount: number;
  sales: number;
}

export interface FinancialSettings {
  taxes: MetaTax[];
  fees: SaleFee[];
  accounts: { id: number; label: string }[];
  products: ProductCostProfile[];
}
