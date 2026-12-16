using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingAccountGroup
    {
        public bool Authorized { get; set; }
        public string AvailableAccountCount { get; set; }
        public string Description { get; set; }
        public string FallbackMode { get; set; }
        public string GroupCode { get; set; }
        public string GroupName { get; set; }
        public string Id { get; set; }
        public string MemberAccountCount { get; set; }
        public List<string>? Modalities { get; set; }
        public List<string> ResourceCodes { get; set; }
        public List<string> ResourceGroupCodes { get; set; }
        public string RoutingStrategy { get; set; }
        public string SaleMultiplier { get; set; }
        public string Status { get; set; }
        public List<AppRoutingSupportedModelEntry> SupportedModels { get; set; }
        public List<string> SupportedVendors { get; set; }
        public List<string>? Tags { get; set; }
        public string? VendorCode { get; set; }
    }
}
