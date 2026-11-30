using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class FirewallRuleItem
    {
        public string Id { get; set; }
        public string Reason { get; set; }
        public string Time { get; set; }
        public string Type { get; set; }
        public string Value { get; set; }
    }
}
