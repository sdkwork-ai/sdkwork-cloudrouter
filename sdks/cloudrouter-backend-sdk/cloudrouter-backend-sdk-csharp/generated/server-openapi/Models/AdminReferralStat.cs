using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminReferralStat
    {
        public string BonusAwarded { get; set; }
        public string Id { get; set; }
        public string Inviter { get; set; }
        public string Link { get; set; }
        public string TotalInvited { get; set; }
        public string TotalRevenue { get; set; }
    }
}
