using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminAnalyticsTrendPoint
    {
        public string Points { get; set; }
        public string Requests { get; set; }
        public string Time { get; set; }
        public string Tokens { get; set; }
        public string Users { get; set; }
    }
}
