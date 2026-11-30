using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupRouteExplanation
    {
        public string AccountGroupId { get; set; }
        public string ApiCode { get; set; }
        public string ApiKeyId { get; set; }
        public string BillingMeter { get; set; }
        public List<UpstreamRouteExplainIssue> BlockedReasons { get; set; }
        public int CandidateCount { get; set; }
        public string Capability { get; set; }
        public string CatalogKey { get; set; }
        public string GroupCode { get; set; }
        public string Id { get; set; }
        public string Model { get; set; }
        public string PricingPlanCode { get; set; }
        public bool Ready { get; set; }
        public string ResourceCode { get; set; }
        public List<UpstreamRouteExplainCandidate> SelectedCandidates { get; set; }
        public string Source { get; set; }
        public List<UpstreamRouteExplainIssue> Warnings { get; set; }
    }
}
