using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialPricingProductGroup
    {
        public List<OfficialPricingRegionOption> AvailableRegions { get; set; }
        public string? CatalogKey { get; set; }
        public string CurrencyCode { get; set; }
        public string DefaultRegionCode { get; set; }
        public List<string> GroupCodes { get; set; }
        public string GroupKey { get; set; }
        public string PriceBookCode { get; set; }
        public string PriceBookVersion { get; set; }
        public string ProductCode { get; set; }
        public string ProductDisplayName { get; set; }
        public string ProductKind { get; set; }
        public string ProviderCode { get; set; }
        public List<OfficialPricingRate> Rates { get; set; }
        public string RegionCode { get; set; }
        public bool RegionFallback { get; set; }
        public string ResourceCode { get; set; }
        public string ResourceDisplayName { get; set; }
        public string ResourceType { get; set; }
        public string VendorCode { get; set; }
    }
}
