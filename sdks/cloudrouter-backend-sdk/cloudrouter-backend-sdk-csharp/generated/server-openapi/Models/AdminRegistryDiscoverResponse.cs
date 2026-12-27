using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminRegistryDiscoverResponse
    {
        public string ServiceName { get; set; }
        public List<Dictionary<string, object>> Targets { get; set; }
    }
}
