using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminAnalyticsSummary
    {
        public string ActiveModels { get; set; }
        public string ActiveUsers { get; set; }
        public string AveragePointsPerRequest { get; set; }
        public string AverageTokensPerRequest { get; set; }
        public string ErrorRate { get; set; }
        public string FailedRequests { get; set; }
        public string SuccessfulRequests { get; set; }
        public string TotalPoints { get; set; }
        public string TotalRequests { get; set; }
        public string TotalTokens { get; set; }
        public string TotalUsers { get; set; }
        public string UpstreamCost { get; set; }
    }
}
