using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class ReplaceUpstreamSupplierAuthMethodsRequest
    {
        public List<UpstreamSupplierAuthMethodInput> Items { get; set; }
    }
}
