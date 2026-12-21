using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Open.Models
{
    public class OpenAiRechargeOptions
    {
        public string Agreement { get; set; }
        public string CurrencyCode { get; set; }
        public bool CustomAmountSupported { get; set; }
        public List<OpenAiRechargeOption> Items { get; set; }
        public string? MaxAmount { get; set; }
        public string? MinAmount { get; set; }
        public string PointsUnit { get; set; }
    }
}
