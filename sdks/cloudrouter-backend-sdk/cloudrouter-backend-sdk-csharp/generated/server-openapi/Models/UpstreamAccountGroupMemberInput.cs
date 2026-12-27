using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupMemberInput
    {
        public string AccountId { get; set; }
        public bool? Enabled { get; set; }
        public int? Priority { get; set; }
        public int? RoutingWeight { get; set; }
        public int? Status { get; set; }
        public List<UpstreamAccountGroupModelListEntry>? SupportedModels { get; set; }
    }
}
