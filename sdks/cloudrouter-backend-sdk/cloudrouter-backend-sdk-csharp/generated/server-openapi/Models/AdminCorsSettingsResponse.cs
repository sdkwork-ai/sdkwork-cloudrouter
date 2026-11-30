using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminCorsSettingsResponse
    {
        public string? AppliedAt { get; set; }
        public int CacheTtlSeconds { get; set; }
        public Dictionary<string, object> Defaults { get; set; }
        public Dictionary<string, object> Deployment { get; set; }
        public Dictionary<string, object> Effective { get; set; }
        public string Environment { get; set; }
        public List<string> EnvironmentOptions { get; set; }
        public Dictionary<string, object>? EnvironmentOverride { get; set; }
        public List<Dictionary<string, object>> Origins { get; set; }
        public bool ProductionLike { get; set; }
        public string Version { get; set; }
    }
}
