using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class ChainPolicyInput
    {
        public Dictionary<string, object>? Concurrency { get; set; }
        public Dictionary<string, object>? IpAccess { get; set; }
        public string? PolicyName { get; set; }
        public Dictionary<string, object>? Stages { get; set; }
    }
}
