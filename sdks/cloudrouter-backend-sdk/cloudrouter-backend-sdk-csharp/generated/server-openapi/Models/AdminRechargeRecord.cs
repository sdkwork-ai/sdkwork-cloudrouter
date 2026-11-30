using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminRechargeRecord
    {
        public string Amount { get; set; }
        public string Id { get; set; }
        public string Method { get; set; }
        public string Status { get; set; }
        public string Time { get; set; }
        public string TradeNo { get; set; }
        public string UsdCredited { get; set; }
        public string User { get; set; }
        public string UserId { get; set; }
    }
}
