using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamSupplierModelListEntry
    {
        public List<string> Models { get; set; }
        public string VendorCode { get; set; }
    }
}
