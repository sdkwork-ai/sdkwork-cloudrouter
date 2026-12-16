using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class SettlementChartPoint
    {
        public MediaResource Audio { get; set; }
        public string Day { get; set; }
        public MediaResource Image { get; set; }
        public MediaResource Music { get; set; }
        public string Text { get; set; }
        public MediaResource Video { get; set; }
    }
}
