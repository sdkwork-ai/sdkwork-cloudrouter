using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamRouteExplainCandidate
    {
        public string AccountGroupCode { get; set; }
        public string AccountGroupId { get; set; }
        public string AccountId { get; set; }
        public string ApiCode { get; set; }
        public string CatalogKey { get; set; }
        public string Kind { get; set; }
        public string PricingPlanCode { get; set; }
        public string ProviderModel { get; set; }
        public string RegionCode { get; set; }
        public string RequestedModel { get; set; }
        public string SupplierCode { get; set; }
        public string TimeoutMs { get; set; }
    }
}
