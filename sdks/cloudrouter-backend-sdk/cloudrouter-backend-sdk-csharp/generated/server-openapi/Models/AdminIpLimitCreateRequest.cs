using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminIpLimitCreateRequest
    {
        public string BlockDuration { get; set; }
        public double Rpm { get; set; }
        public double Rps { get; set; }
        public string RuleName { get; set; }
        public string TargetIp { get; set; }
    }
}
