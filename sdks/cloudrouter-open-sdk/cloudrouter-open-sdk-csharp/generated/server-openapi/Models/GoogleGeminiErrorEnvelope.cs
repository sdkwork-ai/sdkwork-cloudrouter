using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class GoogleGeminiErrorEnvelope
    {
        public Dictionary<string, string> Error { get; set; }
    }
}
