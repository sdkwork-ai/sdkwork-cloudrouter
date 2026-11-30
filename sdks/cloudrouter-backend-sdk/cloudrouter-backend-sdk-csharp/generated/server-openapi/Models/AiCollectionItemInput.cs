using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AiCollectionItemInput
    {
        public string? CapabilityIconRef { get; set; }
        public string CapabilityKey { get; set; }
        public string? CapabilityName { get; set; }
        public string CapabilityType { get; set; }
        public string? CapabilityVersion { get; set; }
        public Dictionary<string, string>? Config { get; set; }
        public bool? Enabled { get; set; }
        public int? SortOrder { get; set; }
    }
}
