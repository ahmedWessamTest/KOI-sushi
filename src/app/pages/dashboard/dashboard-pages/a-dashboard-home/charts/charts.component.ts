import { Component, effect, input } from "@angular/core";
import { ISuperAdminResponse } from "../../../../../core/Interfaces/m-home/IHomeStatics";
import { ChartModule } from "primeng/chart";
import { CardModule } from "primeng/card";
import { CommonModule } from "@angular/common";
import ChartDataLabels from "chartjs-plugin-datalabels";
import { Color, NgxChartsModule, ScaleType } from "@swimlane/ngx-charts";
import { Chart } from "chart.js";
import { LoadingDataBannerComponent } from "../../../../../shared/components/loading-data-banner/loading-data-banner.component";

@Component({
  selector: "app-charts",
  standalone: true,
  imports: [ChartModule, CardModule, CommonModule, NgxChartsModule, LoadingDataBannerComponent],
  templateUrl: "./charts.component.html",
  styleUrl: "./charts.component.scss",
})
export class ChartsComponent {
  Statics = input<ISuperAdminResponse>();
  showBarCharts = input<boolean>(true);

  ngOnInit(): void {
    this.Statics();
  }

  constructor() {
    Chart.register(ChartDataLabels);

    effect(() => {
      this.Statics();
      this.initializeTotalComparisonData();
      this.initializeBranchComparisonDataSecond();
    });
  }

  // Chart Data
  totalDeliveredData: any;
  totalRevenueData: any;
  hasTotalOrdersData = false;
  hasTotalRevenueData = false;
  branchOrderData: { name: string; series: { name: string; value: number }[]; hasData: boolean }[] = [];
  branchRevenueData: { name: string; series: { name: string; value: number }[]; hasData: boolean }[] = [];

  colorScheme: Color = {
    name: "customScheme",
    selectable: true,
    group: ScaleType.Ordinal,
    domain: ["#2EB432", "#F44336"], // Swapped: Delivered (green), Cancelled (red)
  };

  private toSafeNumber(value: unknown): number {
    const num = Number(value);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }

  initializeTotalComparisonData() {
    const totalDelivered = this.toSafeNumber(this.Statics()?.totalDelivered);
    const totalCancelled = this.toSafeNumber(this.Statics()?.totalCancelled);
    this.hasTotalOrdersData = totalDelivered > 0 || totalCancelled > 0;

    // Pie chart for Total Delivered vs Cancelled Orders
    this.totalDeliveredData = {
      labels: ["Total Delivered Orders", "Total Cancelled Orders"],
      datasets: [
        {
          label: "Orders Comparison",
          data: [totalDelivered, totalCancelled],
          backgroundColor: ["#2EB432", "#F44336"], // Swapped: Delivered (green), Cancelled (red)
          borderColor: ["#2EB432", "#F44336"], // Swapped: Delivered (green), Cancelled (red)
          borderWidth: 1,
        },
      ],
    };

    const totalDeliveredMoney = this.toSafeNumber(this.Statics()?.totalDeliveredMoney);
    const totalCancelledMoney = this.toSafeNumber(this.Statics()?.totalCancelledMoney);
    this.hasTotalRevenueData = totalDeliveredMoney > 0 || totalCancelledMoney > 0;

    // Pie chart for Total Delivered vs Cancelled Revenue
    this.totalRevenueData = {
      labels: ["Total Delivered Revenue", "Total Cancelled Revenue"],
      datasets: [
        {
          label: "Revenue Comparison",
          data: [totalDeliveredMoney, totalCancelledMoney],
          backgroundColor: ["#2EB432", "#F44336"], // Swapped: Delivered (green), Cancelled (red)
          borderColor: ["#2EB432", "#F44336"], // Swapped: Delivered (green), Cancelled (red)
          borderWidth: 1,
        },
      ],
    };
  }

  // Chart Options with DataLabels for displaying percentages on pie chart slices
  chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
      },
      datalabels: {
        color: "#fff",
        anchor: "center",
        align: "center",
        font: { size: 16, weight: "bold" },
        formatter: (value: any, ctx: any) => {
          const numericValue = Number(value) || 0;
          const total = ctx.dataset.data.reduce((sum: number, data: any) => sum + (Number(data) || 0), 0);
          if (!total || numericValue <= 0) {
            return "";
          }
          return `${((numericValue / total) * 100).toFixed(1)}%`;
        },
      },
    },
  };

  initializeBranchComparisonDataSecond() {
    const branches = this.Statics()?.branches;

    if (branches && branches.length > 0) {
      this.branchOrderData = branches.map((branch) => {
        const deliveredOrders = this.toSafeNumber(branch.delivered_orders);
        const cancelledOrders = this.toSafeNumber(branch.cancelled_orders);
        return {
          name: branch.title_en,
          hasData: deliveredOrders > 0 || cancelledOrders > 0,
          series: [
            { name: "Delivered Orders", value: deliveredOrders },
            { name: "Cancelled Orders", value: cancelledOrders },
          ],
        };
      });

      this.branchRevenueData = branches.map((branch) => {
        const deliveredRevenue = this.toSafeNumber(branch.delivered_orders_money);
        const cancelledRevenue = this.toSafeNumber(branch.cancelled_orders_money);
        return {
          name: branch.title_en,
          hasData: deliveredRevenue > 0 || cancelledRevenue > 0,
          series: [
            { name: "Delivered Revenue", value: deliveredRevenue },
            { name: "Cancelled Revenue", value: cancelledRevenue },
          ],
        };
      });
    } else {
      const fallbackBranchName = "Your Branch";
      const deliveredOrders = this.toSafeNumber(this.Statics()?.totalDelivered);
      const cancelledOrders = this.toSafeNumber(this.Statics()?.totalCancelled);
      const deliveredRevenue = this.toSafeNumber(this.Statics()?.totalDeliveredMoney);
      const cancelledRevenue = this.toSafeNumber(this.Statics()?.totalCancelledMoney);

      this.branchOrderData = [
        {
          name: fallbackBranchName,
          hasData: deliveredOrders > 0 || cancelledOrders > 0,
          series: [
            { name: "Delivered Orders", value: deliveredOrders },
            { name: "Cancelled Orders", value: cancelledOrders },
          ],
        },
      ];

      this.branchRevenueData = [
        {
          name: fallbackBranchName,
          hasData: deliveredRevenue > 0 || cancelledRevenue > 0,
          series: [
            { name: "Delivered Revenue", value: deliveredRevenue },
            { name: "Cancelled Revenue", value: cancelledRevenue },
          ],
        },
      ];
    }
  }
}