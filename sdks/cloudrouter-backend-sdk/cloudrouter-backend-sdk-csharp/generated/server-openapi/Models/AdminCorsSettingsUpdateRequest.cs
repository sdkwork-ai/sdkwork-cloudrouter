using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminCorsSettingsUpdateRequest
    {
        public bool? ClearEnvironmentOverride { get; set; }
        public Dictionary<string, object> Defaults { get; set; }
        public string? Environment { get; set; }
        public Dictionary<string, object>? EnvironmentOverride { get; set; }
        public string? ExpectedVersion { get; set; }
    }
}
