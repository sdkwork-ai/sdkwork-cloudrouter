using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminReferralStatListResponse
    {
        public List<AdminReferralStat> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
