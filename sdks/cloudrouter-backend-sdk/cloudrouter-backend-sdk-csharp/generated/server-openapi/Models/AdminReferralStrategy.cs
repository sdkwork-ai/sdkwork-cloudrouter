using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminReferralStrategy
    {
        public string Description { get; set; }
        public string EndsAt { get; set; }
        public string Id { get; set; }
        public string MaxRewardsPerInviter { get; set; }
        public string Name { get; set; }
        public string RewardTarget { get; set; }
        public string RewardType { get; set; }
        public string RewardValue { get; set; }
        public string StartsAt { get; set; }
        public string Status { get; set; }
        public string TriggerEvent { get; set; }
        public string UpdatedAt { get; set; }
    }
}
