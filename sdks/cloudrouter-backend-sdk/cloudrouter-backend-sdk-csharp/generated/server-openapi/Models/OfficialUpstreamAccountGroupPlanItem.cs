using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialUpstreamAccountGroupPlanItem
    {
        public string GroupCode { get; set; }
        public string GroupName { get; set; }
        public string GroupType { get; set; }
        public string VendorCode { get; set; }
        public string VendorName { get; set; }
    }
}
