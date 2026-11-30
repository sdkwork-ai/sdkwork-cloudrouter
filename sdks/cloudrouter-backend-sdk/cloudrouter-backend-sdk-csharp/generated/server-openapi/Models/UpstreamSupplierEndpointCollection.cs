using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamSupplierEndpointCollection
    {
        public string Id { get; set; }
        public List<UpstreamSupplierEndpoint> Items { get; set; }
    }
}
