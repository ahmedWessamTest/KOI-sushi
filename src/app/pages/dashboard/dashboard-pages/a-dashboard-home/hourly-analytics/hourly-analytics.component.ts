import { CommonModule } from "@angular/common";
import { Component, computed, input, output, signal } from "@angular/core";
import { CardModule } from "primeng/card";
import { ChartModule } from "primeng/chart";
import { IHourlyOrder, ISuperAdminResponse } from "../../../../../core/Interfaces/m-home/IHomeStatics";

export type HourlyChartMode = "combined" | "orders" | "revenue";

export interface NormalizedHourRow {
  hour: number;
  from: string;
  to: string;
  label: string;
  shortLabel: string;
  ordersCount: number;
  totalAmount: number;
  orderSharePct: number;
  revenueSharePct: number;
  avgOrderValue: number;
  isHighlighted: boolean;
}

export interface DaypartMetric {
  id: string;
  name: string;
  rangeLabel: string;
  icon: string;
  ordersCount: number;
  revenue: number;
  orderSharePct: number;
  revenueSharePct: number;
  avgOrderValue: number;
  isTopDaypart: boolean;
}

@Component({
  selector: "app-hourly-analytics",
  standalone: true,
  imports: [CommonModule, CardModule, ChartModule],
  templateUrl: "./hourly-analytics.component.html",
  styleUrl: "./hourly-analytics.component.scss",
})
export class HourlyAnalyticsComponent {
  Statics = input<ISuperAdminResponse>();
  isDateFiltered = input<boolean>(false);
  dateRangeLabel = input<string>("");
  clearFilter = output<void>();

  readonly allHourSlots = Array.from({ length: 24 }, (_, idx) => idx);

  chartMode = signal<HourlyChartMode>("combined");
  activeHoursOnlyChart = signal<boolean>(false);
  showAllHoursInTable = signal<boolean>(false);

  private toSafeNumber(value: unknown): number {
    const num = Number(value);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }

  private formatHourLabel(hour: number): string {
    return `${String(hour).padStart(2, "0")}:00`;
  }

  private formatHour12(hour: number): string {
    const normalized = ((hour % 24) + 24) % 24;
    const suffix = normalized >= 12 ? "PM" : "AM";
    const h12 = normalized % 12 === 0 ? 12 : normalized % 12;
    return `${h12}:00 ${suffix}`;
  }

  private getDaypartInfo(hour: number): { name: string; rangeLabel: string; icon: string } {
    if (hour >= 0 && hour <= 5) {
      return { name: "Late Night", rangeLabel: "00:00 - 06:00", icon: "pi-moon" };
    }
    if (hour >= 6 && hour <= 11) {
      return { name: "Morning", rangeLabel: "06:00 - 12:00", icon: "pi-sun" };
    }
    if (hour >= 12 && hour <= 17) {
      return { name: "Afternoon", rangeLabel: "12:00 - 18:00", icon: "pi-bolt" };
    }
    return { name: "Evening", rangeLabel: "18:00 - 00:00", icon: "pi-star" };
  }

  readonly peakHourSpotlight = computed(() => {
    const statics = this.Statics();
    const peak = statics?.peak_hour;
    const totalOrders = this.toSafeNumber(statics?.totalOrders);
    const ordersCount = this.toSafeNumber(peak?.orders_count);

    if (!peak || !peak.hour || ordersCount <= 0) {
      return {
        hasPeak: false,
        hourNum: null as number | null,
        window24h: "—",
        window12h: "",
        shortLabel: "—",
        ordersCount: 0,
        totalOrders,
        orderSharePct: 0,
        daypartName: "",
        daypartRange: "",
        daypartIcon: "pi-clock",
      };
    }

    const parsedHour = Number.parseInt(String(peak.hour).split(":")[0], 10);
    const isValidHour = Number.isInteger(parsedHour) && parsedHour >= 0 && parsedHour <= 23;
    const nextHour = isValidHour ? (parsedHour + 1) % 24 : 0;

    const window24h = isValidHour
      ? `${this.formatHourLabel(parsedHour)} - ${this.formatHourLabel(nextHour)}`
      : String(peak.hour);
    const window12h = isValidHour
      ? `${this.formatHour12(parsedHour)} – ${this.formatHour12(nextHour)}`
      : "";
    const shortLabel = isValidHour ? this.formatHourLabel(parsedHour) : String(peak.hour).slice(0, 5);
    const daypart = isValidHour
      ? this.getDaypartInfo(parsedHour)
      : { name: "Peak Window", rangeLabel: "", icon: "pi-clock" };

    const orderSharePct = totalOrders > 0 ? Math.min(100, (ordersCount / totalOrders) * 100) : 0;

    return {
      hasPeak: true,
      hourNum: isValidHour ? parsedHour : null,
      window24h,
      window12h,
      shortLabel,
      ordersCount,
      totalOrders,
      orderSharePct,
      daypartName: daypart.name,
      daypartRange: daypart.rangeLabel,
      daypartIcon: daypart.icon,
    };
  });

  readonly normalizedHours = computed<NormalizedHourRow[]>(() => {
    const statics = this.Statics();
    const rawHours: IHourlyOrder[] = statics?.hourly_orders ?? [];
    if (!rawHours.length) {
      return [];
    }

    const summary = statics?.hourly_summary;
    const highlightedSet = new Set<number>(summary?.highlighted_hours ?? []);

    const computedTotalOrders = rawHours.reduce((sum, item) => sum + this.toSafeNumber(item.orders_count), 0);
    const computedTotalRevenue = rawHours.reduce((sum, item) => sum + this.toSafeNumber(item.total_amount), 0);

    const totalOrders = this.toSafeNumber(summary?.total_orders) || computedTotalOrders;
    const totalRevenue = this.toSafeNumber(summary?.total_amount) || computedTotalRevenue;

    return [...rawHours]
      .sort((a, b) => a.hour - b.hour)
      .map((item) => {
        const ordersCount = this.toSafeNumber(item.orders_count);
        const totalAmount = this.toSafeNumber(item.total_amount);
        const isHighlighted = ordersCount > 0 && (Boolean(item.is_highlighted) || highlightedSet.has(item.hour));

        return {
          hour: item.hour,
          from: item.from || this.formatHourLabel(item.hour),
          to: item.to || this.formatHourLabel((item.hour + 1) % 24),
          label: item.label || `${this.formatHourLabel(item.hour)} - ${this.formatHourLabel((item.hour + 1) % 24)}`,
          shortLabel: item.from || this.formatHourLabel(item.hour),
          ordersCount,
          totalAmount,
          orderSharePct: totalOrders > 0 ? (ordersCount / totalOrders) * 100 : 0,
          revenueSharePct: totalRevenue > 0 ? (totalAmount / totalRevenue) * 100 : 0,
          avgOrderValue: ordersCount > 0 ? totalAmount / ordersCount : 0,
          isHighlighted,
        };
      });
  });

  readonly activeHours = computed<NormalizedHourRow[]>(() =>
    this.normalizedHours().filter((h) => h.ordersCount > 0 || h.totalAmount > 0)
  );

  readonly hasHourlyData = computed<boolean>(() => this.activeHours().length > 0);

  readonly summaryMetrics = computed(() => {
    const statics = this.Statics();
    const hours = this.normalizedHours();
    const active = this.activeHours();
    const summary = statics?.hourly_summary;

    const totalOrders =
      this.toSafeNumber(summary?.total_orders) || hours.reduce((sum, h) => sum + h.ordersCount, 0);
    const totalRevenue =
      this.toSafeNumber(summary?.total_amount) || hours.reduce((sum, h) => sum + h.totalAmount, 0);

    const highlightedRows = hours.filter((h) => h.isHighlighted);
    const maxOrdersInHour =
      this.toSafeNumber(summary?.max_orders_in_hour) ||
      hours.reduce((max, h) => Math.max(max, h.ordersCount), 0);

    const peakOrdersRevenue = highlightedRows.reduce((sum, h) => sum + h.totalAmount, 0);
    const peakOrdersTotal = highlightedRows.reduce((sum, h) => sum + h.ordersCount, 0);
    const peakOrdersSharePct = totalOrders > 0 ? (peakOrdersTotal / totalOrders) * 100 : 0;
    const peakRevenueSharePct = totalRevenue > 0 ? (peakOrdersRevenue / totalRevenue) * 100 : 0;

    const peakHourLabels = highlightedRows.map((h) => h.label);
    const fallbackPeakLabel = statics?.peak_hour?.hour ? statics.peak_hour.hour.slice(0, 5) : null;

    const peakRevenueRow = active.reduce<NormalizedHourRow | null>(
      (best, current) => (!best || current.totalAmount > best.totalAmount ? current : best),
      null
    );

    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const avgOrdersPerActiveHour = active.length > 0 ? totalOrders / active.length : 0;

    return {
      totalOrders,
      totalRevenue,
      maxOrdersInHour,
      activeHoursCount: active.length,
      totalHoursCount: hours.length || 24,
      highlightedRows,
      peakHourDisplay:
        peakHourLabels.length > 0 ? peakHourLabels.join(", ") : fallbackPeakLabel ?? "No Peak Yet",
      peakOrdersSharePct,
      peakRevenueSharePct,
      peakOrdersRevenue,
      peakRevenueRow,
      avgOrderValue,
      avgOrdersPerActiveHour,
    };
  });

  readonly dayparts = computed<DaypartMetric[]>(() => {
    const hours = this.normalizedHours();
    const { totalOrders, totalRevenue } = this.summaryMetrics();

    const definitions = [
      { id: "late-night", name: "Late Night", rangeLabel: "00:00 - 06:00", icon: "pi-moon", start: 0, end: 5 },
      { id: "morning", name: "Morning", rangeLabel: "06:00 - 12:00", icon: "pi-sun", start: 6, end: 11 },
      { id: "afternoon", name: "Afternoon", rangeLabel: "12:00 - 18:00", icon: "pi-bolt", start: 12, end: 17 },
      { id: "evening", name: "Evening", rangeLabel: "18:00 - 00:00", icon: "pi-star", start: 18, end: 23 },
    ];

    const buckets = definitions.map((def) => {
      const slice = hours.filter((h) => h.hour >= def.start && h.hour <= def.end);
      const ordersCount = slice.reduce((sum, h) => sum + h.ordersCount, 0);
      const revenue = slice.reduce((sum, h) => sum + h.totalAmount, 0);
      return {
        id: def.id,
        name: def.name,
        rangeLabel: def.rangeLabel,
        icon: def.icon,
        ordersCount,
        revenue,
        orderSharePct: totalOrders > 0 ? (ordersCount / totalOrders) * 100 : 0,
        revenueSharePct: totalRevenue > 0 ? (revenue / totalRevenue) * 100 : 0,
        avgOrderValue: ordersCount > 0 ? revenue / ordersCount : 0,
        isTopDaypart: false,
      };
    });

    const maxOrders = buckets.reduce((max, b) => Math.max(max, b.ordersCount), 0);
    if (maxOrders > 0) {
      buckets.forEach((b) => {
        b.isTopDaypart = b.ordersCount === maxOrders;
      });
    }

    return buckets;
  });

  readonly displayedChartRows = computed<NormalizedHourRow[]>(() =>
    this.activeHoursOnlyChart() ? this.activeHours() : this.normalizedHours()
  );

  readonly displayedTableRows = computed<NormalizedHourRow[]>(() =>
    this.showAllHoursInTable() ? this.normalizedHours() : this.activeHours()
  );

  readonly chartData = computed(() => {
    const rows = this.displayedChartRows();
    const mode = this.chartMode();
    const labels = rows.map((r) => r.shortLabel);

    const barBackgrounds = rows.map((r) =>
      r.isHighlighted ? "#F59E0B" : r.ordersCount > 0 ? "#3B82F6" : "#E2E8F0"
    );
    const barBorders = rows.map((r) =>
      r.isHighlighted ? "#D97706" : r.ordersCount > 0 ? "#2563EB" : "#CBD5E1"
    );

    const revenueBarBackgrounds = rows.map((r) =>
      r.isHighlighted ? "#F59E0B" : r.totalAmount > 0 ? "#10B981" : "#E2E8F0"
    );
    const revenueBarBorders = rows.map((r) =>
      r.isHighlighted ? "#D97706" : r.totalAmount > 0 ? "#059669" : "#CBD5E1"
    );

    const ordersBarDataset = {
      type: "bar",
      label: "Orders Count",
      data: rows.map((r) => r.ordersCount),
      backgroundColor: barBackgrounds,
      borderColor: barBorders,
      borderWidth: 1.5,
      borderRadius: 6,
      maxBarThickness: 36,
      yAxisID: "y",
      order: 2,
      datalabels: {
        display: (ctx: any) => {
          const val = Number(ctx.dataset.data[ctx.dataIndex]) || 0;
          return val > 0;
        },
        anchor: "end",
        align: "top",
        offset: 4,
        backgroundColor: "rgba(255, 255, 255, 0.88)",
        borderRadius: 4,
        padding: { top: 1, bottom: 1, left: 4, right: 4 },
        color: (ctx: any) => (rows[ctx.dataIndex]?.isHighlighted ? "#B45309" : "#334155"),
        font: (ctx: any) => ({
          size: 11,
          weight: rows[ctx.dataIndex]?.isHighlighted ? "bold" : "600",
        }),
      },
    };

    const revenueLineDataset = {
      type: "line",
      label: "Revenue (EGP)",
      data: rows.map((r) => Number(r.totalAmount.toFixed(2))),
      borderColor: "#10B981",
      backgroundColor: "rgba(16, 185, 129, 0.12)",
      borderWidth: 2.5,
      tension: 0.3,
      cubicInterpolationMode: "monotone",
      fill: false,
      pointRadius: rows.map((r) => (r.isHighlighted ? 6 : r.totalAmount > 0 ? 4 : 2)),
      pointHoverRadius: 7,
      pointBackgroundColor: rows.map((r) => (r.isHighlighted ? "#F59E0B" : "#10B981")),
      pointBorderColor: "#ffffff",
      pointBorderWidth: 2,
      yAxisID: "y1",
      order: 1,
      datalabels: {
        display: false,
      },
    };

    const revenueBarDataset = {
      type: "bar",
      label: "Revenue (EGP)",
      data: rows.map((r) => Number(r.totalAmount.toFixed(2))),
      backgroundColor: revenueBarBackgrounds,
      borderColor: revenueBarBorders,
      borderWidth: 1.5,
      borderRadius: 6,
      maxBarThickness: 36,
      yAxisID: "y",
      datalabels: {
        display: false,
      },
    };

    if (mode === "orders") {
      return { labels, datasets: [ordersBarDataset] };
    }

    if (mode === "revenue") {
      return { labels, datasets: [revenueBarDataset] };
    }

    return {
      labels,
      datasets: [ordersBarDataset, revenueLineDataset],
    };
  });

  readonly chartOptions = computed(() => {
    const rows = this.displayedChartRows();
    const mode = this.chartMode();
    const isCombined = mode === "combined";
    const isRevenueOnly = mode === "revenue";

    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: "index",
        intersect: false,
      },
      layout: {
        padding: {
          top: 24,
          right: 8,
          left: 4,
          bottom: 4,
        },
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          backgroundColor: "#0F172A",
          titleColor: "#F8FAFC",
          bodyColor: "#E2E8F0",
          padding: 12,
          cornerRadius: 8,
          displayColors: true,
          callbacks: {
            title: (items: any[]) => {
              const idx = items[0]?.dataIndex ?? -1;
              const row = rows[idx];
              if (!row) return "";
              return row.isHighlighted ? `${row.label}  ★ Peak Hour` : row.label;
            },
            label: (ctx: any) => {
              const row = rows[ctx.dataIndex];
              if (!row) return "";
              if (ctx.dataset.label === "Orders Count") {
                return ` Orders: ${row.ordersCount} (${row.orderSharePct.toFixed(1)}% of day)`;
              }
              return ` Revenue: EGP ${row.totalAmount.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })} (${row.revenueSharePct.toFixed(1)}% of day)`;
            },
            afterBody: (items: any[]) => {
              const idx = items[0]?.dataIndex ?? -1;
              const row = rows[idx];
              if (!row || row.ordersCount <= 0) return "";
              return `\nAvg. Order Value: EGP ${row.avgOrderValue.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`;
            },
          },
        },
        datalabels: {
          display: false,
        },
      },
      scales: {
        x: {
          grid: {
            display: false,
          },
          ticks: {
            color: "#64748B",
            font: { size: 11 },
            maxRotation: 45,
            minRotation: 0,
          },
        },
        y: {
          type: "linear",
          position: "left",
          beginAtZero: true,
          grace: "18%",
          title: {
            display: true,
            text: isRevenueOnly ? "Revenue (EGP)" : "Orders Count",
            color: "#475569",
            font: { size: 12, weight: "600" },
          },
          ticks: {
            color: "#64748B",
            ...(isRevenueOnly ? {} : { precision: 0 }),
          },
          grid: {
            color: "#F1F5F9",
          },
        },
        ...(isCombined
          ? {
              y1: {
                type: "linear",
                position: "right",
                beginAtZero: true,
                grace: "18%",
                title: {
                  display: true,
                  text: "Revenue (EGP)",
                  color: "#059669",
                  font: { size: 12, weight: "600" },
                },
                ticks: {
                  color: "#059669",
                },
                grid: {
                  drawOnChartArea: false,
                },
              },
            }
          : {}),
      },
    };
  });

  setChartMode(mode: HourlyChartMode): void {
    this.chartMode.set(mode);
  }

  toggleActiveHoursChart(): void {
    this.activeHoursOnlyChart.update((v) => !v);
  }

  toggleTableHoursScope(): void {
    this.showAllHoursInTable.update((v) => !v);
  }
}
