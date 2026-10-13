import type { BillingPlanId } from "./types";

export interface CalendarBillingSecret {
  calendarId: string;
  plan: BillingPlanId;
  customerKey: string;
  billingKey: string;
  cardLabel: string;
  nextChargeAt: string;
  lastChargedAt: string;
  lastPaymentKey: string;
  payerId: string;
  trialStartedAt?: string;
  trialNotice2dAt?: string;
  trialNotice1dAt?: string;
  decisionNoticeAt?: string;
  cancelAt?: string;
  writeLocked?: boolean;
  lapsedAt?: string;
}

export interface BillingCheckoutRecord {
  customerKey: string;
  calendarId: string;
  plan: BillingPlanId;
  memberId: string;
  createdAt: string;
  completedAt?: string;
}

export const CHECKOUT_COOKIE = "wecal_billing_checkout";
