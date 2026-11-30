using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class PricingDefaultRegionCreateRequest
    {
        public string CatalogKey { get; set; }
        public string CurrencyCode { get; set; }
        public string DefaultRegionCode { get; set; }
        public string? Description { get; set; }
        public string? EffectiveFrom { get; set; }
        public string? EffectiveTo { get; set; }
        public string ProductCode { get; set; }
        public string? ProviderCode { get; set; }
        public string? ResourceCode { get; set; }
        public string VendorCode { get; set; }
    }
}
