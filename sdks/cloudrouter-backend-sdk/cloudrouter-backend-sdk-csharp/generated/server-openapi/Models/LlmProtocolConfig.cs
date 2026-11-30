using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class LlmProtocolConfig
    {
        public string BaseUrl { get; set; }
        public string ProtocolCode { get; set; }
    }
}
