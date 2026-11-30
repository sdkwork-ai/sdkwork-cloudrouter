using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminPricingRule
    {
        public string? CatalogKey { get; set; }
        public List<Dictionary<string, object>>? Conditions { get; set; }
        public string? CreatedAt { get; set; }
        public string? EffectiveFrom { get; set; }
        public string? EffectiveTo { get; set; }
        public string FormulaMode { get; set; }
        public string Id { get; set; }
        public string? MarkupAmount { get; set; }
        public string? MeterCode { get; set; }
        public string? Multiplier { get; set; }
        public string? OperationCode { get; set; }
        public string? PlanCode { get; set; }
        public string PricingPlanId { get; set; }
        public int? Priority { get; set; }
        public string? ProductCode { get; set; }
        public string? ProviderCode { get; set; }
        public string? RegionCode { get; set; }
        public string RuleCode { get; set; }
        public Dictionary<string, object>? Schedule { get; set; }
        public string Status { get; set; }
        public string? UnitPriceOverride { get; set; }
        public string? UpdatedAt { get; set; }
    }
}
