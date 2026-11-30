using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminDashboardOverview
    {
        public string ActiveUsers { get; set; }
        public List<AdminDashboardPieChartItem> ModelDistribution { get; set; }
        public List<AdminDashboardPieChartItem> Multimodal { get; set; }
        public List<AdminDashboardRecentUsageItem> RecentUsage { get; set; }
        public List<AdminDashboardTrafficItem> Traffic { get; set; }
        public List<AdminDashboardPieChartItem> UserConsumption { get; set; }
    }
}
