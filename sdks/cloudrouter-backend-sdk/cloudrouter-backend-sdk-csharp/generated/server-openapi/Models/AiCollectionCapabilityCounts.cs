using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AiCollectionCapabilityCounts
    {
        public string Agent { get; set; }
        public string Mcp { get; set; }
        public string Plugin { get; set; }
        public string Skill { get; set; }
    }
}
