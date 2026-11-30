using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamSupplierEndpointListResponse
    {
        public List<UpstreamSupplierEndpoint> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
