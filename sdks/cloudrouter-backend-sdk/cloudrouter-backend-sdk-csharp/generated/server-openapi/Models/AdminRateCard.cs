using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminRateCard
    {
        public string? CreatedAt { get; set; }
        public string? EffectiveFrom { get; set; }
        public string? EffectiveTo { get; set; }
        public string Id { get; set; }
        public string? PlanCode { get; set; }
        public string? PlanName { get; set; }
        public string PricingPlanId { get; set; }
        public int? Priority { get; set; }
        public string Status { get; set; }
        public string? SubjectCode { get; set; }
        public string? SubjectId { get; set; }
        public string SubjectType { get; set; }
        public string? UpdatedAt { get; set; }
    }
}
