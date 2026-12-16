"use client";

import React, { createContext, useContext, useState } from "react";
import { PaymentType } from "@prisma/client";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
}

export interface ShellPaymentMethod {
  id: string;
  name: string;
  type: PaymentType;
  linkedAccountName: string | null;
}

export interface ShellBucketRule {
  id: string;
  name: string;
  icon: string;
  storageAccountName: string;
}

export interface QuickBucketOption {
  id: string;
  bucketRuleId: string;
  name: string;
  icon: string;
  remaining: number;
  storageAccountName: string;
  isClosed: boolean;
}

export interface DrawerPrefill {
  mode?: "expense" | "income";
  amount?: number;
  description?: string;
  monthlyBucketId?: string;
  month?: number;
  year?: number;
}

interface DashboardContextValue {
  openNewExpense: (prefill?: DrawerPrefill) => void;
  openReallocate: (toBucketId?: string) => void;
  setActiveMonthBuckets: (
    month: number,
    year: number,
    buckets: QuickBucketOption[]
  ) => void;
  activeMonth: number;
  activeYear: number;
  activeBuckets: QuickBucketOption[];
  isExpenseDrawerOpen: boolean;
  setExpenseDrawerOpen: (open: boolean) => void;
  prefill: DrawerPrefill | null;
  isReallocateOpen: boolean;
  setReallocateOpen: (open: boolean) => void;
  reallocateToBucketId: string | undefined;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function DashboardProvider({
  children,
  initialMonth,
  initialYear,
  initialBuckets,
}: {
  children: React.ReactNode;
  initialMonth: number;
  initialYear: number;
  initialBuckets: QuickBucketOption[];
}) {
  const [activeMonth, setActiveMonth] = useState(initialMonth);
  const [activeYear, setActiveYear] = useState(initialYear);
  const [activeBuckets, setActiveBuckets] =
    useState<QuickBucketOption[]>(initialBuckets);

  const [isExpenseDrawerOpen, setExpenseDrawerOpen] = useState(false);
  const [prefill, setPrefill] = useState<DrawerPrefill | null>(null);

  const [isReallocateOpen, setReallocateOpen] = useState(false);
  const [reallocateToBucketId, setReallocateToBucketId] = useState<
    string | undefined
  >(undefined);

  const openNewExpense = (nextPrefill?: DrawerPrefill) => {
    setPrefill(nextPrefill ?? null);
    setExpenseDrawerOpen(true);
  };

  const openReallocate = (toBucketId?: string) => {
    setReallocateToBucketId(toBucketId);
    setReallocateOpen(true);
  };

  const setActiveMonthBuckets = (
    month: number,
    year: number,
    buckets: QuickBucketOption[]
  ) => {
    setActiveMonth(month);
    setActiveYear(year);
    setActiveBuckets(buckets);
  };

  return (
    <DashboardContext.Provider
      value={{
        openNewExpense,
        openReallocate,
        setActiveMonthBuckets,
        activeMonth,
        activeYear,
        activeBuckets,
        isExpenseDrawerOpen,
        setExpenseDrawerOpen,
        prefill,
        isReallocateOpen,
        setReallocateOpen,
        reallocateToBucketId,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error("useDashboard deve ser usado dentro de DashboardProvider.");
  }
  return ctx;
}
