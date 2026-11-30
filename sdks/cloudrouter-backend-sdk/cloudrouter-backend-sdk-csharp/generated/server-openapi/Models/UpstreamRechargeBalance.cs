using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamRechargeBalance
    {
        public string Amount { get; set; }
        public string CheckedAt { get; set; }
        public string CurrencyCode { get; set; }
        public string Frozen { get; set; }
        public string Unit { get; set; }
    }
}
