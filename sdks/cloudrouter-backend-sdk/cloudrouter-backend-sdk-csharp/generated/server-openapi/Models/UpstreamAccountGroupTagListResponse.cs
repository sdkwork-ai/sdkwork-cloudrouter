using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupTagListResponse
    {
        public List<UpstreamAccountGroupTag> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
