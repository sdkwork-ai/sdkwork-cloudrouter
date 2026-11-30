using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialPricingRegionOption
    {
        public string CurrencyCode { get; set; }
        public bool IsGlobal { get; set; }
        public int RateCount { get; set; }
        public string RegionCode { get; set; }
    }
}
