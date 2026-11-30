using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class ReplaceUpstreamAccountGroupResourcesRequest
    {
        public List<UpstreamResourceEntitlementInput> Items { get; set; }
    }
}
