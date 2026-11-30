using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class IpLimitRuleItem
    {
        public string BlockDuration { get; set; }
        public string Id { get; set; }
        public double Rpm { get; set; }
        public double Rps { get; set; }
        public string RuleName { get; set; }
        public string Status { get; set; }
        public string TargetIp { get; set; }
    }
}
