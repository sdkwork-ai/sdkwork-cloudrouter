using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamRouteExplainIssue
    {
        public string Code { get; set; }
        public string Message { get; set; }
        public string Severity { get; set; }
    }
}
