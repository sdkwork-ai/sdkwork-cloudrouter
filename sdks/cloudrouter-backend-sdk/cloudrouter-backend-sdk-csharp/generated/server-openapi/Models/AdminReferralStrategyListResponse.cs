using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminReferralStrategyListResponse
    {
        public List<AdminReferralStrategy> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
