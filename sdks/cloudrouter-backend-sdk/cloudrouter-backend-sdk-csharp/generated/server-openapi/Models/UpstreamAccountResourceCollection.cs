using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountResourceCollection
    {
        public string Id { get; set; }
        public List<UpstreamResourceEntitlement> Items { get; set; }
    }
}
