using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class CreateUpstreamSupplierRechargeOrderRequest
    {
        public string? Amount { get; set; }
        public string? PackageId { get; set; }
        public string? PaymentMethod { get; set; }
    }
}
