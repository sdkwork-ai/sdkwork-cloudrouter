using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamRechargeOrder
    {
        public string Amount { get; set; }
        public string CashierUrl { get; set; }
        public string CreatedAt { get; set; }
        public string CurrencyCode { get; set; }
        public string ExpiresAt { get; set; }
        public string Id { get; set; }
        public string NextAction { get; set; }
        public string OrderId { get; set; }
        public string OrderNo { get; set; }
        public string OutTradeNo { get; set; }
        public string PaidAt { get; set; }
        public int Points { get; set; }
        public string QrCodePayload { get; set; }
        public string Status { get; set; }
    }
}
