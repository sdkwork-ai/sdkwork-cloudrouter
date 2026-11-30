using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminAnalyticsModelRankItem
    {
        public string AverageTokensPerRequest { get; set; }
        public string CatalogKey { get; set; }
        public string ErrorRate { get; set; }
        public string Modality { get; set; }
        public string Model { get; set; }
        public string Points { get; set; }
        public int Rank { get; set; }
        public string RequestCount { get; set; }
        public string TotalTokens { get; set; }
        public string UpstreamCost { get; set; }
        public string UserCount { get; set; }
        public string Vendor { get; set; }
    }
}
