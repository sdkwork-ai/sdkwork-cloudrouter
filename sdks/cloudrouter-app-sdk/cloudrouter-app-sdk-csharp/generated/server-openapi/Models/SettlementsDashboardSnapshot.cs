using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class SettlementsDashboardSnapshot
    {
        public List<SettlementBill> Bills { get; set; }
        public List<SettlementChartPoint> ChartData { get; set; }
    }
}
