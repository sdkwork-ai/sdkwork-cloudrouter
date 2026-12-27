using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupMember
    {
        public string AccountCode { get; set; }
        public string AccountId { get; set; }
        public string AccountName { get; set; }
        public bool Enabled { get; set; }
        public string Id { get; set; }
        public int Priority { get; set; }
        public int RoutingWeight { get; set; }
        public int Status { get; set; }
        public List<UpstreamAccountGroupModelListEntry> SupportedModels { get; set; }
    }
}
