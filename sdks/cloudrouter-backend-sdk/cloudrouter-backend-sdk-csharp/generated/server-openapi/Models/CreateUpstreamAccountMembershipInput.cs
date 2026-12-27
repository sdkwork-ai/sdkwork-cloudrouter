using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class CreateUpstreamAccountMembershipInput
    {
        public bool? Enabled { get; set; }
        public string GroupId { get; set; }
        public int? Priority { get; set; }
        public int? RoutingWeight { get; set; }
        public List<UpstreamAccountGroupModelListEntry>? SupportedModels { get; set; }
    }
}
