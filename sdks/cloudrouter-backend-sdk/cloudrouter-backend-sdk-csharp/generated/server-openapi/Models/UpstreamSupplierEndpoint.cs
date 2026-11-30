using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamSupplierEndpoint
    {
        public string BaseUrl { get; set; }
        public string EndpointCode { get; set; }
        public string EndpointName { get; set; }
        public int Environment { get; set; }
        public int HealthStatus { get; set; }
        public string Id { get; set; }
        public int Priority { get; set; }
        public string ProtocolCode { get; set; }
        public string RegionCode { get; set; }
        public int RoutingWeight { get; set; }
        public int Status { get; set; }
        public int TimeoutMs { get; set; }
        public List<string> VendorCodes { get; set; }
    }
}
