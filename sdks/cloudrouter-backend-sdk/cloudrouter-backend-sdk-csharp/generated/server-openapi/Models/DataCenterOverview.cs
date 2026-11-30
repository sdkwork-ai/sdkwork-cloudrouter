using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DataCenterOverview
    {
        public string PendingExports { get; set; }
        public string Sources { get; set; }
        public string SuccessRate { get; set; }
        public string Tables { get; set; }
        public string TodayInstances { get; set; }
    }
}
