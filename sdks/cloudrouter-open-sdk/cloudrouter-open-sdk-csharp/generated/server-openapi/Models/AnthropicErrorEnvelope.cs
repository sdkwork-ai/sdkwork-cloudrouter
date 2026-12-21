using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class AnthropicErrorEnvelope
    {
        public Dictionary<string, string> Error { get; set; }
        public string RequestId { get; set; }
        public string Type { get; set; }
    }
}
