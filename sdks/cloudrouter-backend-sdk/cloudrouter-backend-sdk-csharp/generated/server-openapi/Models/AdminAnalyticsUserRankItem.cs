using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminAnalyticsUserRankItem
    {
        public string? Email { get; set; }
        public List<AdminAnalyticsPieItem> ModelDistribution { get; set; }
        public string Points { get; set; }
        public int Rank { get; set; }
        public string RequestCount { get; set; }
        public string TotalTokens { get; set; }
        public string UserId { get; set; }
        public string UserName { get; set; }
    }
}
