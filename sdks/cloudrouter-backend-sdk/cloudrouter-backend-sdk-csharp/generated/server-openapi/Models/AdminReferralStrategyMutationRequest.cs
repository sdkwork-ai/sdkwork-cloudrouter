using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminReferralStrategyMutationRequest
    {
        public string? Description { get; set; }
        public string? EndsAt { get; set; }
        public int? MaxRewardsPerInviter { get; set; }
        public string? Name { get; set; }
        public string? RewardTarget { get; set; }
        public string? RewardType { get; set; }
        public string? RewardValue { get; set; }
        public string? StartsAt { get; set; }
        public string? Status { get; set; }
        public string? TriggerEvent { get; set; }
    }
}
