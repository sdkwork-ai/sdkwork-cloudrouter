using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminPricingPlan
    {
        public string BasePriceSide { get; set; }
        public string? ChargeMode { get; set; }
        public string? CreatedAt { get; set; }
        public string CurrencyCode { get; set; }
        public string? EffectiveFrom { get; set; }
        public string? EffectiveTo { get; set; }
        public string FallbackPolicy { get; set; }
        public string Id { get; set; }
        public string MinimumChargeAmount { get; set; }
        public string PlanCode { get; set; }
        public string PlanName { get; set; }
        public string RoundingMode { get; set; }
        public string? SettlementMode { get; set; }
        public string Status { get; set; }
        public string? UpdatedAt { get; set; }
        public string? Version { get; set; }
    }
}
