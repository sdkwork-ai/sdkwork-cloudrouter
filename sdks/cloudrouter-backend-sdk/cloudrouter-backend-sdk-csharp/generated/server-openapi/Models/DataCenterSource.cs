using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DataCenterSource
    {
        public string Health { get; set; }
        public string Id { get; set; }
        public string Kind { get; set; }
        public string LastTestedAt { get; set; }
        public string Name { get; set; }
        public string TableCount { get; set; }
    }
}
