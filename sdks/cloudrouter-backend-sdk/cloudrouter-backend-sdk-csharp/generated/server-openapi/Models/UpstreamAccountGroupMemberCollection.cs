using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupMemberCollection
    {
        public string Id { get; set; }
        public List<UpstreamAccountGroupMember> Items { get; set; }
    }
}
