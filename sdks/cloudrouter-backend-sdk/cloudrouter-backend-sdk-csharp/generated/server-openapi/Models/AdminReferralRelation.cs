using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminReferralRelation
    {
        public string ClaimedAt { get; set; }
        public string Id { get; set; }
        public string InviteCode { get; set; }
        public string Invitee { get; set; }
        public string Inviter { get; set; }
        public string RewardStatus { get; set; }
        public string Source { get; set; }
    }
}
