using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminDashboardPieChartItem
    {
        public string Color { get; set; }
        public string Name { get; set; }
        public double Value { get; set; }
    }
}
