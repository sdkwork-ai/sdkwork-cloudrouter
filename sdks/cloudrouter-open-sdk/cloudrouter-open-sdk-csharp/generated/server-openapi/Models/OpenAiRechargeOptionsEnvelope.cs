using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class OpenAiRechargeOptionsEnvelope
    {
        public int Code { get; set; }
        public OpenAiRechargeOptions Data { get; set; }
        public string TraceId { get; set; }
    }
}
