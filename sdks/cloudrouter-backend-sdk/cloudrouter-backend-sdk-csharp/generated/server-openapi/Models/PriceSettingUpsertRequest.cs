using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class PriceSettingUpsertRequest
    {
        public string? EffectiveFrom { get; set; }
        public string? EffectiveTo { get; set; }
        public string FormulaMode { get; set; }
        public string? MarkupAmount { get; set; }
        public string? Multiplier { get; set; }
        public string OfficialRateCode { get; set; }
        public string PricingPlanId { get; set; }
        public string? Priority { get; set; }
        public string? RuleId { get; set; }
        public Dictionary<string, object>? Schedule { get; set; }
        public string? Status { get; set; }
        public string? UnitPriceOverride { get; set; }
    }
}
