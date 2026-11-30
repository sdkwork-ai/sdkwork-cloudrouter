using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class CacheOverview
    {
        public List<Dictionary<string, string>> Instances { get; set; }
        public List<Dictionary<string, string>> NamespacePolicies { get; set; }
        public Dictionary<string, string> Summary { get; set; }
    }
}
