using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupBillingPeakWindow
    {
        public List<int> DaysOfWeek { get; set; }
        public int EndDayOffset { get; set; }
        public string EndTime { get; set; }
        public bool? HolidayOnly { get; set; }
        public string StartTime { get; set; }
        public string WindowCode { get; set; }
    }
}
