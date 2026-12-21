using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class OpenAiRechargeOrderEnvelope
    {
        public int Code { get; set; }
        public OpenAiRechargeOrder Data { get; set; }
        public string TraceId { get; set; }
    }
}
