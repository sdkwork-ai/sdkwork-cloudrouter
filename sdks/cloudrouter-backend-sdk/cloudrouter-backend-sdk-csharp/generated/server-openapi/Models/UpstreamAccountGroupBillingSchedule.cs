using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupBillingSchedule
    {
        public List<string> HolidayDates { get; set; }
        public List<UpstreamAccountGroupBillingPeakWindow> PeakWindows { get; set; }
        public string TimeZone { get; set; }
    }
}
