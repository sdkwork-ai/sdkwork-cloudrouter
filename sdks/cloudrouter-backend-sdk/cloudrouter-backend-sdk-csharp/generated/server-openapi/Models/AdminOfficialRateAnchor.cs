using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminOfficialRateAnchor
    {
        public string CatalogKey { get; set; }
        public string CurrencyCode { get; set; }
        public string? EffectiveFrom { get; set; }
        public string? EffectiveTo { get; set; }
        public string MeterCode { get; set; }
        public string MeterDisplayName { get; set; }
        public string OperationCode { get; set; }
        public string ProductCode { get; set; }
        public string ProviderCode { get; set; }
        public string RateCode { get; set; }
        public string RegionCode { get; set; }
        public string ResourceCode { get; set; }
        public string ResourceType { get; set; }
        public string UnitCode { get; set; }
        public string UnitPrice { get; set; }
        public string UnitSize { get; set; }
        public string VendorCode { get; set; }
    }
}
