using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppApiKeyItem
    {
        public string AccountGroup { get; set; }
        public string AccountGroupName { get; set; }
        public List<string> AccountGroups { get; set; }
        public string Created { get; set; }
        public bool DefaultForRuntime { get; set; }
        public string Expires { get; set; }
        public List<Dictionary<string, object>>? GroupBindings { get; set; }
        public string Id { get; set; }
        public string IpLimit { get; set; }
        public string MaskedKey { get; set; }
        public List<string> Modalities { get; set; }
        public string Name { get; set; }
        public string Quota { get; set; }
        public string? Rate { get; set; }
        public string? RawKey { get; set; }
        public string Status { get; set; }
        public string UsedQuota { get; set; }
    }
}
