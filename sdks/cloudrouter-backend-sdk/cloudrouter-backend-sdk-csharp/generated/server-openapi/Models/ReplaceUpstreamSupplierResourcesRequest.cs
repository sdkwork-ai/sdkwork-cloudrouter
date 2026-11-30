using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class ReplaceUpstreamSupplierResourcesRequest
    {
        public List<UpstreamResourceEntitlementInput> Items { get; set; }
    }
}
