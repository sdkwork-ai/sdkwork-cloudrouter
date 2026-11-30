using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminRuntimeRegionSettingsResponse
    {
        public string CurrentRegionCode { get; set; }
        public string CurrentRegionName { get; set; }
        public string Remark { get; set; }
    }
}
