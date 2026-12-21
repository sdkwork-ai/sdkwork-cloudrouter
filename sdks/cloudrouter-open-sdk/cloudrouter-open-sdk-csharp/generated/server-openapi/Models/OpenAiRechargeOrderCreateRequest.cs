using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class OpenAiRechargeOrderCreateRequest
    {
        public string? Amount { get; set; }
        public string? IdempotencyKey { get; set; }
        public string? PackageId { get; set; }
        public string? PaymentMethod { get; set; }
    }
}
