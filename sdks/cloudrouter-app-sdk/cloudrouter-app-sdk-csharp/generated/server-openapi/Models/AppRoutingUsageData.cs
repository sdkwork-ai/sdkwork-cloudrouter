using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingUsageData
    {
        public string Latency { get; set; }
        public string Requests { get; set; }
        public string Time { get; set; }
    }
}
