using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class CreateUpstreamAccountGroupRequest
    {
        public UpstreamAccountGroupBillingSchedule? BillingSchedule { get; set; }
        public string? Description { get; set; }
        public int? Environment { get; set; }
        public string? FallbackMode { get; set; }
        public string? GroupCode { get; set; }
        public string GroupName { get; set; }
        public string? GroupType { get; set; }
        public List<string>? Modalities { get; set; }
        public List<Dictionary<string, object>>? ModelBlacklist { get; set; }
        public List<Dictionary<string, object>>? ModelWhitelist { get; set; }
        public int? Priority { get; set; }
        public string? RoutingStrategy { get; set; }
        public string? SaleMultiplier { get; set; }
        public int? Status { get; set; }
        public List<Dictionary<string, object>>? SupportedModels { get; set; }
        public List<string>? SupportedVendors { get; set; }
        public List<string>? Tags { get; set; }
    }
}
