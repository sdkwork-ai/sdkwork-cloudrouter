using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class ReplaceUpstreamSupplierEndpointsRequest
    {
        public List<UpstreamSupplierEndpointInput> Items { get; set; }
    }
}
