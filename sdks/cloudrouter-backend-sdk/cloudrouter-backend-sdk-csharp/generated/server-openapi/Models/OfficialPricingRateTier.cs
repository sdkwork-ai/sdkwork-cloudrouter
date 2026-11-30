using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialPricingRateTier
    {
        public string CurrencyCode { get; set; }
        public string FlatAmount { get; set; }
        public string LowerBound { get; set; }
        public string TierCode { get; set; }
        public string UnitPrice { get; set; }
        public string UnitSize { get; set; }
        public string? UpperBound { get; set; }
    }
}
