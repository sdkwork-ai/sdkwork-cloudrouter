using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminRegistryRegisterRequest
    {
        public string Endpoint { get; set; }
        public string InstanceId { get; set; }
        public int? LeaseTtlSeconds { get; set; }
        public Dictionary<string, string>? Metadata { get; set; }
        public int? Priority { get; set; }
        public string? Region { get; set; }
        public string ServiceName { get; set; }
        public string? Version { get; set; }
        public int? Weight { get; set; }
        public string? Zone { get; set; }
    }
}
