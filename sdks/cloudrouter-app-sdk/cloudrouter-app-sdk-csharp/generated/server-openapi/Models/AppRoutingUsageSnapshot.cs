using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingUsageSnapshot
    {
        public List<AppRoutingUsageData> ChartData { get; set; }
        public List<AppRoutingModelStats> ModelStats { get; set; }
    }
}
