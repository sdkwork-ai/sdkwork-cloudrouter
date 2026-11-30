using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupResourcePriceCollection
    {
        public string Id { get; set; }
        public List<UpstreamAccountGroupResourcePrice> Items { get; set; }
    }
}
