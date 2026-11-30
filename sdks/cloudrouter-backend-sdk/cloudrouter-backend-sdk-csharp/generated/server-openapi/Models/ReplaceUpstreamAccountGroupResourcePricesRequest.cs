using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class ReplaceUpstreamAccountGroupResourcePricesRequest
    {
        public List<UpstreamAccountGroupResourcePriceInput> Items { get; set; }
    }
}
