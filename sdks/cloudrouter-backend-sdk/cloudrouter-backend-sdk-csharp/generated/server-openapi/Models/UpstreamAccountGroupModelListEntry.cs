using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupModelListEntry
    {
        public List<string> Models { get; set; }
        public string VendorCode { get; set; }
    }
}
