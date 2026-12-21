using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class ArkErrorEnvelope
    {
        public Dictionary<string, string> Error { get; set; }
    }
}
