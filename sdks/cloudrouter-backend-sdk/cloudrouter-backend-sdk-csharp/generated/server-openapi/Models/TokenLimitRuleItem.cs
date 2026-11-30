using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class TokenLimitRuleItem
    {
        public double Burst { get; set; }
        public string Id { get; set; }
        public string KeyPrefix { get; set; }
        public double Rpd { get; set; }
        public double Rps { get; set; }
        public string Status { get; set; }
        public string User { get; set; }
    }
}
