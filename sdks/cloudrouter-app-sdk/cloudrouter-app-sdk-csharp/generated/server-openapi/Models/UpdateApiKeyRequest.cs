using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class UpdateApiKeyRequest
    {
        public string? AccountGroup { get; set; }
        public List<string>? AccountGroups { get; set; }
        public Dictionary<string, object>? Chain { get; set; }
        public bool? DefaultForRuntime { get; set; }
        public string? Expires { get; set; }
        public List<Dictionary<string, object>>? GroupRoutingPolicies { get; set; }
        public string? IpLimit { get; set; }
        public bool? IsUnlimitedQuota { get; set; }
        public List<string>? Modalities { get; set; }
        public string? Name { get; set; }
        public string? Quota { get; set; }
    }
}
