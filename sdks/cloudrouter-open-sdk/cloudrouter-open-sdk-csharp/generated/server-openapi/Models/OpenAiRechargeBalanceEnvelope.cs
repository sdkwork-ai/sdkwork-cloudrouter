using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class OpenAiRechargeBalanceEnvelope
    {
        public int Code { get; set; }
        public OpenAiRechargeBalance Data { get; set; }
        public string TraceId { get; set; }
    }
}
