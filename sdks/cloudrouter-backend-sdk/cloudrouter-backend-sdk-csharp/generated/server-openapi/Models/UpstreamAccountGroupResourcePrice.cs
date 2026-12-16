using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupResourcePrice
    {
        public string AccountGroupCodeSnapshot { get; set; }
        public string AccountGroupId { get; set; }
        public UpstreamAccountGroupBillingSchedule? BillingSchedule { get; set; }
        public string CatalogKey { get; set; }
        public string CurrencyCode { get; set; }
        public string EffectiveFrom { get; set; }
        public string EffectiveTo { get; set; }
        public string Id { get; set; }
        public string MarkupAmount { get; set; }
        public string MeterCode { get; set; }
        public string Multiplier { get; set; }
        public string OperationCode { get; set; }
        public string PriceMode { get; set; }
        public string ProviderCode { get; set; }
        public string RegionCode { get; set; }
        public string ResourceType { get; set; }
        public int Status { get; set; }
        public string UnitPriceOverride { get; set; }
        public string Uuid { get; set; }
    }
}
