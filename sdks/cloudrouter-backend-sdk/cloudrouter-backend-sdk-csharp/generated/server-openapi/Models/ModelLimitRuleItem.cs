using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class ModelLimitRuleItem
    {
        public string AccountGroup { get; set; }
        public string AccountGroupId { get; set; }
        public string AccountGroupName { get; set; }
        public string Id { get; set; }
        public string Model { get; set; }
        public double Rpm { get; set; }
        public string Status { get; set; }
        public double Tpm { get; set; }
    }
}
