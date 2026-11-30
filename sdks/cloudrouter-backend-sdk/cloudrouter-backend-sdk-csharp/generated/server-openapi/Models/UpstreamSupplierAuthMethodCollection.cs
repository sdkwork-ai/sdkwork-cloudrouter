using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamSupplierAuthMethodCollection
    {
        public string Id { get; set; }
        public List<UpstreamSupplierAuthMethod> Items { get; set; }
    }
}
