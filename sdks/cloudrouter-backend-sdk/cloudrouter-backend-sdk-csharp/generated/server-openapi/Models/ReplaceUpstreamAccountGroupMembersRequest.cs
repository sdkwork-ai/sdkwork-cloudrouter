using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class ReplaceUpstreamAccountGroupMembersRequest
    {
        public List<UpstreamAccountGroupMemberInput> Items { get; set; }
    }
}
