using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DiscoverUpstreamAccountModelsResponse
    {
        public string AccountId { get; set; }
        public string AuthMethodCode { get; set; }
        public string BaseUrl { get; set; }
        public string DiscoveredAt { get; set; }
        public string LatencyMs { get; set; }
        public List<string> Models { get; set; }
        public int StatusCode { get; set; }
        public string SupplierCode { get; set; }
        public string SupplierId { get; set; }
    }
}
