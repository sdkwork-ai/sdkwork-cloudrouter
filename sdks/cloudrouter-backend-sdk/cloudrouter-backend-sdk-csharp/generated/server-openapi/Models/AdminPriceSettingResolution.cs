using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminPriceSettingResolution
    {
        public string CurrencyCode { get; set; }
        public AdminOfficialRateAnchor Official { get; set; }
        public string PricingPlanCode { get; set; }
        public string PricingPlanId { get; set; }
        public string RegionCode { get; set; }
        public bool RegionFallback { get; set; }
        public string ResolvedUnitPrice { get; set; }
        public AdminPricingRule? Rule { get; set; }
        public string Source { get; set; }
    }
}
