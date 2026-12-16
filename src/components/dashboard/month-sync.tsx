"use client";

import { useEffect } from "react";
import {
  useDashboard,
  type QuickBucketOption,
} from "@/components/dashboard/dashboard-context";

/**
 * Sincroniza o mês/ano e os baldes carregados na página atual com o DashboardContext
 * para que o botão "+" da BottomNav sempre abra a gaveta no mês visualizado.
 */
export function MonthSync({
  month,
  year,
  buckets,
}: {
  month: number;
  year: number;
  buckets: QuickBucketOption[];
}) {
  const { setActiveMonthBuckets } = useDashboard();

  useEffect(() => {
    setActiveMonthBuckets(month, year, buckets);
  }, [month, year, buckets, setActiveMonthBuckets]);

  return null;
}
