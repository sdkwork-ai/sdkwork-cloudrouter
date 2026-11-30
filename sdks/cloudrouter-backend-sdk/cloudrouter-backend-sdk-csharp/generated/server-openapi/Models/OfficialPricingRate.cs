using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialPricingRate
    {
        public string? ApiFormat { get; set; }
        public string Billability { get; set; }
        public string CalculationMode { get; set; }
        public List<string>? Capabilities { get; set; }
        public string? CatalogKey { get; set; }
        public string ChargeTiming { get; set; }
        public List<OfficialPricingRateCondition> Conditions { get; set; }
        public string? ContextTokens { get; set; }
        public string CurrencyCode { get; set; }
        public string EffectiveFrom { get; set; }
        public string? EffectiveTo { get; set; }
        public string? EndpointCode { get; set; }
        public OfficialPricingFormula? Formula { get; set; }
        public List<string> GroupCodes { get; set; }
        public List<string>? InputModalities { get; set; }
        public string? MaxInputTokens { get; set; }
        public string? MaxOutputTokens { get; set; }
        public string MeterCode { get; set; }
        public string MeterDisplayName { get; set; }
        public string MinimumQuantity { get; set; }
        public string OperationCode { get; set; }
        public string OperationDisplayName { get; set; }
        public string OperationKind { get; set; }
        public List<string>? OutputModalities { get; set; }
        public string PriceBookCode { get; set; }
        public string PriceBookVersion { get; set; }
        public int? Priority { get; set; }
        public string ProductCode { get; set; }
        public string ProductDisplayName { get; set; }
        public string ProductKind { get; set; }
        public string ProviderCode { get; set; }
        public string QuantityAggregation { get; set; }
        public string QuantityKind { get; set; }
        public string? QuantityStep { get; set; }
        public string RateCode { get; set; }
        public string RateHash { get; set; }
        public string? RateVariant { get; set; }
        public string RegionCode { get; set; }
        public string ResourceCode { get; set; }
        public string ResourceType { get; set; }
        public Dictionary<string, object>? Schedule { get; set; }
        public string SourceObservedAt { get; set; }
        public string SourceUrl { get; set; }
        public bool? SupportsJsonSchema { get; set; }
        public bool? SupportsStreaming { get; set; }
        public bool? SupportsTools { get; set; }
        public List<OfficialPricingRateTier> Tiers { get; set; }
        public string UnitCode { get; set; }
        public string UnitPrice { get; set; }
        public string UnitSize { get; set; }
        public List<string>? UsageScopes { get; set; }
        public string VendorCode { get; set; }
    }
}
