using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DiscoverUpstreamAccountModelsRequest
    {
        public string? AccountId { get; set; }
        public string? ApiKey { get; set; }
        public string AuthMethodCode { get; set; }
        public string BaseUrl { get; set; }
        public string SupplierId { get; set; }
        public int? TimeoutMs { get; set; }
    }
}
