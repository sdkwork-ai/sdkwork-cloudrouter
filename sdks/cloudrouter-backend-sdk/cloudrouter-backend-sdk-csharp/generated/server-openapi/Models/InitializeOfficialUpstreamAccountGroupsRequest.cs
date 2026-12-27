using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class InitializeOfficialUpstreamAccountGroupsRequest
    {
        public bool? DryRun { get; set; }
        public string? Locale { get; set; }
    }
}
