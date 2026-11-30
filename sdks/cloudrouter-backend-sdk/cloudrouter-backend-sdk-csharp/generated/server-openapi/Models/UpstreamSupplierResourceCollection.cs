using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamSupplierResourceCollection
    {
        public string Id { get; set; }
        public List<UpstreamResourceEntitlement> Items { get; set; }
    }
}
