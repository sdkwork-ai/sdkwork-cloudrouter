using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupMemberListResponse
    {
        public List<UpstreamAccountGroupMember> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
