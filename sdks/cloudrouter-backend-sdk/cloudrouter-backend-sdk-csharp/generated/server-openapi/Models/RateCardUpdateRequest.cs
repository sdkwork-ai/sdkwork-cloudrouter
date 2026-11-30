using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class RateCardUpdateRequest
    {
        public string? EffectiveFrom { get; set; }
        public string? EffectiveTo { get; set; }
        public string PricingPlanId { get; set; }
        public int? Priority { get; set; }
        public string Status { get; set; }
        public string? SubjectCode { get; set; }
        public string? SubjectId { get; set; }
        public string SubjectType { get; set; }
    }
}
